// Google API access is confined to these tab names. Range and field names never come from a client.
export class Problem extends Error {
  constructor(status,message){super(message);this.status=status}
}
const deny=(status,message)=>{throw new Problem(status,message)};
const specs={
  vocabulary:{name:'Vocabulary',id:'Word ID',columns:['Word ID','Purhépecha','Spanish','English definition','English confirmed?','Alternative Spanish','Alternative Purhépecha','Review status','Practice','Prompt cue','Part of Speech','Topic','Subtopic','Other topics','Root ID','Morphological breakdown','Stem status','Difficulty','Priority','Mnemonic','Mnemonic English','Mnemonic Spanish','Example Purhépecha','Example Spanish','IPA','Base entry ID','English basis','Base source']},
  answers:{name:'Answers',id:'Answer ID',columns:['Answer ID','Word ID','Language','Proposed answer','Decision','Source entry IDs']},
  profiles:{name:'Source profiles',id:'Source',columns:['Source','Work','Edition','Author or team']},
  review:{name:'Needs review',id:'Case ID'}
};
const queues={
  mnemonic:{sheet:'vocabulary',field:'Mnemonic',letter:'X',open:'',title:['Purhépecha','Spanish'],details:['Part of Speech','English definition','Base entry ID','Topic']},
  english:{sheet:'vocabulary',field:'English confirmed?',letter:'E',open:'Unconfirmed',title:['Purhépecha','Spanish'],details:['English definition','English basis','Base entry ID'],options:['Unconfirmed','Confirmed','Revise']},
  answer:{sheet:'answers',field:'Decision',letter:'G',open:'Pending',title:['Learning form','Proposed answer'],details:['Word ID','Spanish sense','Language','Sources','Source entry IDs','Relationship','Evidence and limits','Review IDs'],options:['Pending','Same + accept','Link only','Separate']},
  review:{sheet:'review',field:'Case status',letter:'G',open:'Open',title:['Focus','Issue'],details:['Evidence','Suggested decision','Word IDs','Source entry IDs','Answer IDs','Your notes'],options:['Open','Reviewed','Deferred']}
};

const text=v=>String(v??'').trim();
const valueAt=(row,i)=>String(row[i]??'');
function validateHeader(header,spec,extra=[]){
  if(header[0]!==spec.id||[...extra,spec.id].some(k=>header.filter(h=>h===k).length!==1))deny(422,'Check the column names and ID column in '+spec.name+'.');
}
export function googleSheets(sheetId,getToken,send=fetch){
  if(!/^[\w-]{12,}$/.test(sheetId||''))deny(503,'Set the spreadsheet ID in Worker secrets.');
  const url='https://sheets.googleapis.com/v4/spreadsheets/'+sheetId+'/values';
  async function query(path,opts){
    const r=await send(url+path,{...opts,headers:{Authorization:'Bearer '+await getToken(),'Content-Type':'application/json'},redirect:'error'});
    if(!r.ok){
      if(r.status===429)deny(429,'Sheets is busy. Wait a minute and refresh.');
      deny(502,'Google Sheets could not complete the request. Check access, tab names and ranges.');
    }
    return r.json();
  }
  return {
    async read(name,...ranges){
      const params=new URLSearchParams({majorDimension:'ROWS',valueRenderOption:'FORMATTED_VALUE'});
      for(const range of ranges)params.append('ranges',"'"+name+"'!"+range);
      const r=await query(':batchGet?'+params);
      if(r.valueRanges?.length!==ranges.length)deny(502,'Incomplete spreadsheet response.');
      return r.valueRanges.map(v=>v.values||[]);
    },
    async write(name,range,value){
      const path='/'+encodeURIComponent("'"+name+"'!"+range)+'?valueInputOption=RAW';
      const r=await query(path,{method:'PUT',body:JSON.stringify({values:[[value]]})});
      if(r.updatedCells!==1)deny(502,'Check the updated cell before trying again.');
    }
  };
}
async function readPage(db,spec,page,required){
  if(!Number.isInteger(page)||page<0||page>=150)deny(400,'Invalid page.');
  const pageSize=spec===specs.answers?500:250;
  const start=2+page*pageSize,end=start+pageSize-1;
  const [head,ids,rows]=await db.read(spec.name,'1:1','A:A',start+':'+end);
  const header=head[0]||[];
  validateHeader(header,spec,required);
  const fields=Object.fromEntries(header.flatMap((name,i)=>name?[[name,i]]:[]));
  return {rows,fields,more:ids.length>end,header};
}
const required={
  vocabulary:['Purhépecha','Spanish','Review status','Practice','Base source','Base entry ID','English confirmed?','English definition','Alternative Spanish','Alternative Purhépecha','Mnemonic'],
  answers:['Word ID','Proposed answer','Language','Decision','Base source','Source entry IDs'],
  profiles:['Work','Edition']
};
export async function feed(db,kind,page){
  if(!Object.hasOwn(required,kind))deny(404,'Unknown course section.');
  const spec=specs[kind],part=await readPage(db,spec,page,required[kind]);
  const out={rows:[],more:part.more,hold:0,unsafe:0};
  const {fields}=part;
  for(const row of part.rows){
    const get=key=>text(row[fields[key]]);
    if(!row.length||row.every(x=>!text(x)))continue;
    if(kind!=='profiles'&&get('Base source')!=='003 Chamoreau')continue;
    if(kind==='answers'&&get('Decision')!=='Same + accept')continue;
    if(kind==='vocabulary'){
      if(!/^P\d+$/.test(get('Word ID')))deny(422,'Check for missing Vocabulary IDs.');
      if(!['Provisional','Verified'].includes(get('Review status'))||!['Both ways','With cue'].includes(get('Practice'))){out.hold++;continue}
      if(!get('Purhépecha')||!get('Spanish')||(get('Practice')==='With cue'&&!get('Prompt cue'))){out.unsafe++;continue}
    }
    const record={};
    for(const key of spec.columns){
      const value=get(key);
      if(value)record[key]=value;
    }
    if(kind==='vocabulary'&&get('English confirmed?').toLowerCase()==='revise')delete record['English definition'];
    out.rows.push(record);
  }
  return out;
}
function config(kind){
  if(!Object.hasOwn(queues,kind))deny(400,'Unknown editor queue.');
  const q=queues[kind];return {...q,spec:specs[q.sheet]};
}
const match=s=>text(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘ʼ]/g,"'");
export async function list(db,{kind,page,query,filter}){
  const q=config(kind);
  if(!['open','all'].includes(filter)||typeof query!=='string'||query.length>200)deny(400,'Check the filter.');
  const {rows,fields,more}=await readPage(db,q.spec,page,[q.field,...q.title]);
  const items=[],needle=match(query);
  for(const row of rows){
    const get=key=>valueAt(row,fields[key]);
    const id=get(q.spec.id),value=get(q.field),title=q.title.map(get).filter(Boolean).join(' · ');
    if(!id||filter==='open'&&text(value)!==q.open)continue;
    const details=q.details.map(k=>[k,get(k)]).filter(([,v])=>v);
    if(needle&&!match([id,title,...details.map(d=>d[1])].join(' ')).includes(needle))continue;
    items.push({id,title,details,field:q.field,options:q.options||null,value});
  }
  return {items,more};
}
export async function save(db,{kind,id,value,previous}){
  const q=config(kind);
  if(typeof id!=='string'||!/^([APR])\d+$/.test(id)||typeof value!=='string'||value.length>3000||typeof previous!=='string'||(q.options&&!q.options.includes(value)))deny(400,'Invalid record or change.');
  const name=q.spec.name;
  const [head,ids]=await db.read(name,'1:1','A:A');
  const header=head[0]||[];
  validateHeader(header,q.spec,[q.field]);
  const col=q.letter.charCodeAt(0)-65;
  if(header[col]!==q.field)deny(409,'The expected column moved. Check '+name+' before editing.');
  const matches=ids.flatMap(([key],i)=>text(key)===id?[i+1]:[]);
  if(matches.length!==1)deny(409,'The record ID is missing or duplicated.');
  const n=matches[0];
  const [latest,record]=await db.read(name,'1:1',n+':'+n);
  const row=record[0]||[];
  if(latest[0]?.[col]!==q.field||latest[0]?.[0]!==q.spec.id||row[0]!==id||valueAt(row,col)!==previous)deny(409,'This record changed. Reload it and review your change again.');
  if(previous!==value)await db.write(name,q.letter+n,value);
  return {ok:true,id};
}

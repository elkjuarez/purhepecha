// Restricted OOXML reader for the project's Excel and Google Sheets exports.
// Only selected worksheets are read. No formulas, macros or links are executed.
const utf = new TextDecoder();
const maxSize = 96 * 1024 * 1024;
const fail = msg => {throw new Error(msg)};
function zip(bytes) {
  if(bytes.byteLength>maxSize) fail("Workbook exceeds 96 MB.");
  const dv = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>dv.getUint16(i,true), u32=i=>dv.getUint32(i,true);
  let end=bytes.length-22;
  while(end>=0 && end>=bytes.length-65557 && u32(end)!==0x06054b50)end--;
  if(end<0||u32(end)!==0x06054b50)fail('Select an unencrypted .xlsx workbook.');
  const files=new Map();
  let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(u32(pos)!==0x02014b50)fail("Invalid workbook directory.");
    const name=utf.decode(bytes.subarray(pos+46,pos+46+u16(pos+28)));
    files.set(name,{method:u16(pos+10),packed:u32(pos+20),size:u32(pos+24),start:u32(pos+42)});
    pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
  }
  return async name=>{
    const item=files.get(name);
    if(!item)return '';
    const {start,packed,size,method}=item;
    if(size>maxSize || ![0,8].includes(method))fail("Unsupported sheet compression or size.");
    const offset=start+30+u16(start+26)+u16(start+28);
    const blob=new Blob([bytes.subarray(offset,offset+packed)]);
    if(method===0)return blob.text();
    const parts=[], decoder=new TextDecoder();
    const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let len=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      len+=value.length;
      if(len>size){await reader.cancel();fail('Invalid sheet size.')}
      parts.push(decoder.decode(value,{stream:true}));
    }
    if(len!==size)fail('Incomplete worksheet.');
    return parts.join('')+decoder.decode();
  };
}
function decode(s){
  return s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(_,key)=>key[0]==='#'?
    String.fromCodePoint(key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1))):
    ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[key]);
}
function attrs(s){
  return Object.fromEntries([...s.matchAll(/([\w:.-]+)\s*=\s*(["'])(.*?)\2/gs)].map(m=>[m[1],decode(m[3])]));
}
function rich(s){return [...s.matchAll(/<t(?:\s[^>]*)?>(.*?)<\/t>/gs)].map(m=>decode(m[1])).join('')}
function rows(xml, strings){
  const headers={},out=[];
  let first=true;
  for(const row of xml.matchAll(/<row\b[^>]*?(?:\/>|>(.*?)<\/row>)/gs)){
    if(!row[1])continue;
    const obj=Object.create(null);
    for(const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)){
      const at=attrs(cell[1]),col=at.r?.match(/^[A-Z]+/)?.[0];
      if(!col||!cell[2]||at.t==='e')continue;
      const v=cell[2].match(/<v(?:\s[^>]*)?>(.*?)<\/v>/s)?.[1]??'';
      const value=(at.t==='s'?(strings[Number(v)]||''):at.t==='inlineStr'?rich(cell[2]):decode(v)).trim();
      if(first)headers[col]=value;
      else if(headers[col]&&value)obj[headers[col]]=value;
    }
    if(!first && Object.keys(obj).length)out.push(obj);
    first=false;
  }
  return {headers:Object.values(headers),data:out};
}
export async function readWorkbook(bytes){
  const get=zip(bytes);
  const wb=await get('xl/workbook.xml'), rels=await get('xl/_rels/workbook.xml.rels');
  const targets=new Map([...rels.matchAll(/<Relationship\b[^>]+>/g)].map(m=>{
    const a=attrs(m[0]);return [a.Id,a.Target?.startsWith('/')?a.Target.slice(1):'xl/'+a.Target];
  }));
  const sheets=new Map([...wb.matchAll(/<sheet\b[^>]+>/g)].map(m=>{
    const a=attrs(m[0]);return [a.name,targets.get(a['r:id'])];
  }));
  const ss=await get('xl/sharedStrings.xml');
  const strings=Array.from(ss.matchAll(/<si\b[^>]*?(?:\/>|>(.*?)<\/si>)/gs),m=>rich(m[1]||''));
  const result={};
  for(const [name,required] of Object.entries({
    Vocabulary:['Word ID','Purhépecha','Spanish','Base source','Review status','Practice'],
    Answers:['Word ID','Language','Decision','Proposed answer'],
    '003 Chamoreau':[],'Source profiles':[],Topics:[],'Word families':[]
  })){
    if(!required.length&&!sheets.has(name))continue;
    const {headers,data}=rows(await get(sheets.get(name)),strings);
    const missing=required.filter(k=>!headers.includes(k));
    if(missing.length)fail(name+' is missing '+missing.join(', ')+'. Check your export.');
    result[name]=data;
  }
  return result;
}
export function mapping(tsv){
  const [head,...rows]=tsv.trimEnd().split(/\r?\n/).map(row=>row.split('\t'));
  return Object.fromEntries(rows.map(row=>{
    const x=key=>row[head.indexOf(key)]||'';
    return [x('Word ID'),{area:x('Proposed area'),topic:x('Proposed topic'),theme:x('Proposed theme'),
      role:x('Proposed role'),core:+x('Core order'),order:+x('Lesson A')*10+(+x('Position A')),
      earlier:x('Suggested earlier ID'),check:x('Editorial check')}];
  }));
}
export const norm=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[’‘ʼ´`]/g,"'").replace(/\s+/g,' ').trim();
const list=s=>(s||'').split('|').map(s=>s.trim()).filter(Boolean);
export function course(book,map){
  const approved=new Map(),alts=new Map(), seen=new Set(),cards=[], counts={source:0,hold:0,unsafe:0};
  const orig=Object.fromEntries((book['003 Chamoreau']||[]).map(r=>[r['Source entry ID'],r]));
  for(const r of book.Answers){
    const k=r['Word ID']+':'+r.Language;
    if(r.Decision!=='Same + accept'||!r['Proposed answer'])continue;
    if(!alts.has(k))alts.set(k,new Set());
    alts.get(k).add(r['Proposed answer']);
    const aKey=k+':'+r['Proposed answer'];
    approved.set(aKey,[...new Set([...(approved.get(aKey)||[]),...list(r['Source entry IDs'])])]);
  }
  for(const r of book.Vocabulary){
    if(r['Base source']!=='003 Chamoreau')continue;
    counts.source++;
    const id=r['Word ID'],p=r['Purhépecha'],es=r.Spanish;
    if(!id||!/^P\d+$/.test(id)||seen.has(id))fail('Missing or duplicate Word ID '+(id||'')+'.');
    seen.add(id);
    if(!['Provisional','Verified'].includes(r['Review status'])||!['Both ways','With cue'].includes(r.Practice)){
      counts.hold++;continue;
    }
    const cue=r['Prompt cue']||'';
    if(!p||!es||(r.Practice==='With cue'&&!cue)){counts.unsafe++;continue}
    const m=map[id]||{},base=r['Base entry ID']||'',original=orig[base]||{};
    const earlier=r['Root ID']||m.earlier;
    cards.push({id,p,es,base,original:original['Original ID']||'',cue,topic:m.topic||r.Topic||'Other',
      theme:m.theme||r.Subtopic||'',other:list(r['Other topics']),pos:r['Part of Speech']||'',
      area:m.area||'Other topics',order:m.order||0,core:m.core||0,starter:m.role==='Starter',
      difficulty:+r.Difficulty||2,priority:r.Priority,check:m.check||'',
      earlier:earlier!==id?earlier||'':'',
      en:norm(r['English confirmed?'])==='revise'?'':r['English definition']||'',
      confirmed:norm(r['English confirmed?'])==='confirmed',enBasis:r['English basis']||'',
      evidence:Object.fromEntries(['Spanish','Purhépecha'].flatMap(lang=>list(r['Alternative '+lang]).map(t=>[lang+':'+t,approved.get(id+':'+lang+':'+t)||[]]).filter(([,entries])=>entries.length))),
      altES:list(r['Alternative Spanish']).filter(s=>alts.get(id+':Spanish')?.has(s)),altP:list(r['Alternative Purhépecha']).filter(s=>alts.get(id+':Purhépecha')?.has(s)),
      mn:r.Mnemonic||'',mnEN:r['Mnemonic English']||'',mnES:r['Mnemonic Spanish']||'',
      parts:r['Morphological breakdown']||'',documented:['Documented','Confirmed'].includes(r['Stem status']),
      ipa:r.IPA||'',exP:r['Example Purhépecha']||'',exES:r['Example Spanish']||'',
      pair:r.Audio||original.Audio||'',pur:r['Audio Purhépecha']||'',spa:r['Audio Spanish']||''});
  }
  if(!cards.length)fail('No eligible Chamoreau entries. Your current course was kept.');
  const index=new Map(cards.map(c=>[c.id,c]));
  for(const key of ['es','p']){
    const groups=new Map();
    for(const c of cards){
      const v=norm(c[key]);if(!groups.has(v))groups.set(v,[]);groups.get(v).push(c);
    }
    for(const c of cards){
      const same=groups.get(norm(c[key]));
      const ambiguous=same.length>1 && (!c.cue||same.some(o=>o!==c&&norm(o.cue)===norm(c.cue)));
      if(key==='es')c.reverse=!ambiguous;
      else c.forward=!ambiguous;
      if(index.get(c.earlier)?.pos!=='Verb')c.earlier='';
    }
  }
  const profiles=Object.fromEntries((book['Source profiles']||[]).filter(r=>r.Source).map(r=>[
    r.Source.split(' ')[0],{name:r.Source.slice(4),work:r.Work,year:String(r.Edition||''),author:r['Author or team']||''}
  ]));
  return {cards,counts,profiles};
}
export function fileStem(c){
  const slug=norm(c.p).replaceAll("'","-").replace(/[^a-záéíóúïîñ0-9]+/gu,'-').replace(/^-|-$/g,'');
  return c.id+'_'+slug;
}
export function manifest(cards){
  const out=[['Word ID','Purhépecha','Spanish','Base entry ID','Original ID','Audio','Combined filename','Audio Purhépecha','Audio Spanish']];
  for(const c of cards){
    const name=fileStem(c);
    out.push([c.id,c.p,c.es,c.base,c.original,c.pair,name+'_both.mp3',c.pur||name+'_pur.mp3',c.spa||name+'_es.mp3']);
  }
  return out.map(row=>row.map(x=>String(x).replace(/[\t\n\r]/g,' ').replace(/^[=+@-]/,"'$&")).join('\t')).join('\n')+'\n';
}

// Include held vocabulary in the local file list without publishing it to lessons.
export function allAudio(book){
  const source=book['003 Chamoreau']||[],lookup=new Map(source.map(r=>[r['Source entry ID'],r]));
  const items=book.Vocabulary.filter(r=>r['Base source']==='003 Chamoreau').map(r=>{
    const id=r['Word ID'],base=r['Base entry ID'],orig=lookup.get(base)||{};
    return {id,p:r.Purhépecha,es:r.Spanish,base,original:orig['Original ID']||'',
      pair:r.Audio||orig.Audio||'',pur:r['Audio Purhépecha']||'',spa:r['Audio Spanish']||'',
      status:r.Practice||'',sourceName:orig.Purhépecha||''};
  });
  const basic=manifest(items).trimEnd().split('\n');
  const safe=v=>String(v).replace(/[\n\r\t]/g,' ').replace(/^[=+@-]/,"'$&");
  const byURL=new Map(),originals=new Map();
  for(const c of items){if(!byURL.has(c.pair))byURL.set(c.pair,[]);byURL.get(c.pair).push(c.id)}
  for(const r of source){if(!originals.has(r.Audio))originals.set(r.Audio,[]);originals.get(r.Audio).push(r['Original ID'])}
  const header=['Practice','Other Word IDs on recording','Other original IDs','Original Purhépecha','Drive ID'];
  return basic.map((line,i)=>{
    const c=items[i-1];
    const extras=i?[c.status,c.pair?byURL.get(c.pair).filter(id=>id!==c.id).join(' | '):'',
      c.pair?(originals.get(c.pair)||[]).filter(k=>k&&k!==c.original).join(' | '):'',
      c.sourceName,c.pair.match(/[?&]id=([A-Za-z0-9_-]+)/)?.[1]||'']:header;
    return line+'\t'+extras.map(safe).join('\t');
  }).join('\n')+'\n';
}

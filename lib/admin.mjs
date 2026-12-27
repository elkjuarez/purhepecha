import {requestJSON} from './remote.mjs';
const groups={mnemonic:'Mnemonics',english:'English',answer:'Answers',review:'Needs review'};
export function editor(h,v){
  const a=v.admin;
  const button=(action,title,style='btn quiet')=>h('button',{className:style,type:'button','data-action':action,disabled:a.busy},title);
  const block=(className,...xs)=>h('div',{className},...xs);
  const option=(value,label)=>h('option',{value},label);
  const item=a.items?.[a.idx];
  const pager=block('actions',a.page>0&&button('adminPrev','Previous page'),a.more&&button('adminNext','Next page'));
  const pageTitle=a.query?'Search results':'Page '+(a.page+1);
  return block('standard',block('pagehead',h('h1',null,'Course editor'),button('go:settings','Close')),
    h('p',{className:'muted'},'Owner access · '+(v.remote.editing?'Editing enabled':'Read-only')+' · '+(!v.remote.configured?'Setup needed':v.remote.test?'Test spreadsheet':'Course spreadsheet')),
    block('actions',...Object.entries(groups).map(([k,t])=>button('adminQueue:'+k,t,k===a.kind?'btn primary':'btn quiet'))),
    h('form',{id:'adminSearch',className:'adminsearch'},h('input',{type:'search',placeholder:'Find a word or record ID',defaultValue:a.query,id:'adminQuery','aria-label':'Find record'}),
      h('select',{id:'adminFilter',defaultValue:a.filter,'aria-label':'Filter'},option('open','Unfinished'),option('all','All records')),
      h('button',{className:'btn primary',disabled:a.busy,type:'submit'},'Find')),
    a.message&&block('notice',a.message),
    a.busy?block('panel','Reading Google Sheets…'):
    block('editor',block('panel',h('h2',null,groups[a.kind]),h('p',{className:'meta'},pageTitle+' · '+a.items.length+' results'),block('recordlist',...a.items.map((r,i)=>button('adminItem:'+i,r.id+' · '+r.title,'editorrow'+(a.idx===i?' current':'')))),!a.items.length&&h('p',null,'No matches on this page.'),pager),
      item&&block('panel record',h('div',{className:'meta'},item.id),h('h2',null,item.title),
        ...item.details.map(([name,value])=>block('fact',h('b',null,name),h('p',null,value))),
        h('label',{className:'note-title',htmlFor:'adminValue'},item.field),
        item.options?h('select',{id:'adminValue',defaultValue:a.draft??item.value,disabled:a.busy},...item.options.map(t=>option(t,t))):
        h('textarea',{id:'adminValue',rows:5,defaultValue:a.draft??item.value,maxLength:3000}),
        v.remote.editing&&block('actions',button('adminPreview','Review change','btn primary')),
        a.draft!=null&&block('notice',h('p',null,'Current · '+(item.value||'Empty')),h('p',null,'Proposed · '+(a.draft||'Empty')),
          block('actions',button('adminSave','Save to Sheet','btn primary'),button('adminCancel','Cancel'))))));
}
export async function edit(v,action,read,draw,call=requestJSON){
  if(!v.remote?.owner||v.admin?.busy)return;
  const [key,arg]=action.split(':');
  if(key==='admin'){
    v.page='admin';v.message='';
    v.admin={kind:'mnemonic',filter:'open',page:0,items:[],query:'',idx:0};
  }
  const a=v.admin;if(!a)return;
  let msg='';
  a.message='';
  if(key==='adminItem'){a.idx=+arg;a.draft=null;draw();return}
  if(key==='adminPreview'){a.draft=read('#adminValue');draw();return}
  if(key==='adminCancel'){a.draft=null;draw();return}
  if(key==='adminSearch'){a.query=read('#adminQuery').trim();a.filter=read('#adminFilter');a.page=0}
  if(key==='adminQueue'){a.kind=arg;a.page=0;a.query='';a.filter='open'}
  if(key==='adminNext')a.page++;
  if(key==='adminPrev')a.page=Math.max(0,a.page-1);
  if(key==='adminSave'&&a.draft!==read('#adminValue')){
    a.draft=read('#adminValue');a.message='The text changed. Review it again before saving.';draw();return;
  }
  a.busy=true;draw();
  try{
    if(key==='adminSave'){
      const row=a.items[a.idx];

      await call('admin/save',{kind:a.kind,id:row.id,value:a.draft,previous:row.value});
      msg='Saved '+row.id+'. '+(v.remote.test?'Only the test copy changed.':'Refresh the course in Settings to see changes now.');
    }
    a.draft=null;
    const get=page=>call('admin/list',{kind:a.kind,page,filter:a.filter,query:a.query});
    const result=await get(a.page);
    if(a.query){
      let page=a.page;
      while(result.more&&page<149){
        const next=await get(++page);
        result.items.push(...next.items);result.more=next.more;
      }
    }
    const idx=key==='adminSave'?Math.min(a.idx,Math.max(0,result.items.length-1)):0;
    Object.assign(a,result,{idx,message:msg});
  }catch(err){if(key!=='adminSave'||msg){a.items=[];a.more=false}a.message=msg+' '+err.message}
  finally{a.busy=false;draw()}
}

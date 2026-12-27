import test from 'node:test';
import assert from 'node:assert/strict';
import {feed,googleSheets,list,Problem,save} from '../cloud/sheets.mjs';
import {route,editStatus,editorAction} from '../cloud/router.mjs';
const origin='https://app.example';
const post={method:'POST',headers:{Origin:origin,'X-Karani':'admin','Content-Type':'application/json'},body:JSON.stringify({kind:'answer'})};
const ask=(path,init,owner=false,env={})=>route(new Request(origin+'/api/'+path,init),env,{identity:async()=>({user:'test',owner})});
const answer=[['Answer ID','Word ID','Learning form','Spanish sense','Language','Proposed answer','Decision','Source entry IDs','Base source','Your notes'],
  ['A1','P00001','form','sense','Spanish','yes','Same + accept','D01-1','003 Chamoreau','private text'],
  ['A2','P00001','form','sense','Spanish','pending','Pending','D02-1','003 Chamoreau','private text']];
function memory(rows=structuredClone(answer)){
  return {writes:[],rows,
    async read(name,...ranges){return ranges.map(range=>{
      if(range==='A:A')return rows.map(r=>[r[0]]);
      const [i,j]=range.split(':').map(Number);
      return rows.slice(i-1,j);
    })},async write(...args){this.writes.push(args)}
  };
}
test('No feed or cached course is reached before authentication',async()=>{
  const r=await route(new Request(origin+'/api/feed/vocabulary/0'),{},{
    identity:async()=>{throw new Problem(401,'Sign in')},cached(){throw Error('must not run')}});
  assert.equal(r.status,401);assert.match(r.headers.get('Cache-Control'),/no-store/);
});
test('An invited learner cannot get the queue or save, including with a spoofed identity header',async()=>{
  for(const action of ['list','save']){
    const r=await ask('admin/'+action,{...post,headers:{...post.headers,'Cf-Access-Authenticated-User-Email':'fake@example.invalid'}});
    assert.equal(r.status,403);
  }
});
test('An owner also needs matching origin and a deliberate POST before reaching the binding',async()=>{
  let calls=0;const env={EDITOR:{run:async()=>{calls++;return {ok:true}}}};
  for(const opts of [undefined,{...post,headers:{...post.headers,Origin:'https://other.example'}},{...post,headers:{...post.headers,'X-Karani':'other'}}]){
    assert.equal((await ask('admin/save',opts,true,env)).status,403);
  }
  assert.equal(calls,0);assert.equal((await ask('admin/save',post,true,env)).status,200);assert.equal(calls,1);
});
test('Session contains no Google credentials or Sheet ID',async()=>{
  const r=await ask('session',undefined,false,{SHEET_ID:'sensitive',READER_JSON:'sensitive',OWNER_EMAIL:'sensitive'});
  assert.doesNotMatch(await r.text(),/sensitive/);
});
test('Feed includes only reviewed answers and allowlisted fields',async()=>{
  const r=await feed(memory(),'answers',0);
  assert.equal(r.rows.length,1);assert.equal(r.rows[0]['Proposed answer'],'yes');
  assert.doesNotMatch(JSON.stringify(r),/private text|pending/);
  await assert.rejects(feed(memory(),'review',0),/Unknown/);
});
test('Owner reads the unfinished queue and can only target one stable ID and fixed decision cell',async()=>{
  const db=memory();
  const r=await list(db,{kind:'answer',query:'A2',filter:'open',page:0});
  assert.equal(r.items.length,1);assert.equal(r.items[0].id,'A2');
  const data={kind:'answer',id:'A2',value:'Link only',previous:'Pending',range:'Vocabulary!A1'};
  await save(db,data);
  assert.deepEqual(db.writes,[['Answers','G3','Link only']]);
  await assert.rejects(save(db,{...data,value:'unexpected'}),/Invalid/);
  await assert.rejects(save(db,{...data,previous:'Link only'}),/changed/);
  db.rows.push(db.rows[2]);await assert.rejects(save(db,data),/duplicated/);
  db.rows[0][6]='other';await assert.rejects(save(db,data),/column/);
  assert.equal(db.writes.length,1);
});
test('Switching to the master disables test writes, and live writes require explicit enablement',async()=>{
  const settings={EDITOR_SHEET_ID:'copy',EDITOR_JSON:'dummy',EDIT_ENABLED:'test'};
  assert.equal(editStatus(settings,'master').editing,true);assert.equal(editStatus(settings,'copy').editing,false);
  const result=await editorAction({...settings,EDITOR_SHEET_ID:'master'},'master','save',{},()=>memory());
  assert.equal(result.status,403);
  assert.equal(editStatus({...settings,EDIT_ENABLED:'live'},'master').editing,false);
});
test('Sheets adapter sends RAW cell text and limits Google requests to a fixed endpoint',async()=>{
  const calls=[];
  const db=googleSheets('example_sheet_123',async()=>'fake',async(url,opts)=>{
    calls.push([new URL(url),opts]);return Response.json(opts.method==='PUT'?{updatedCells:1}:{valueRanges:[{values:[['Word ID']]}]});
  });
  assert.deepEqual(await db.read('Vocabulary','A:A'),[[['Word ID']]]);
  await db.write('Vocabulary','X5','=example');
  const [u,request]=calls[1];
  assert.equal(u.origin,'https://sheets.googleapis.com');
  assert.equal(u.searchParams.get('valueInputOption'),'RAW');assert.equal(request.method,'PUT');
  assert.deepEqual(JSON.parse(request.body).values,[['=example']]);
});

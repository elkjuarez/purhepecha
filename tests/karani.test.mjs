import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import demo from '../data/demo.json' with {type:'json'};
import {listeningPool,grade,begin,submit,advance,typo,fresh} from '../lib/study.mjs';
import {makeModel,route} from '../lib/controller.mjs';
import {view} from '../lib/view.mjs';
import {attachTracks,audioOrigin,fetchCourse} from '../lib/remote.mjs';
import {inventory,stage} from '../scripts/audio.mjs';
import {edit} from '../lib/admin.mjs';
const get=id=>demo.cards.find(c=>c.id===id);
const render=v=>JSON.stringify(view((tag,attrs,...children)=>({tag,attrs,children}),v));
test('English definitions accept infinitives or plain verbs even when hidden',()=>{
  const v=makeModel(demo);v.s.prefs.english=false;
  const c=get('P00001');
  for(const x of ['to play','Play!','JUGAR','jugar'])assert.equal(grade(c,'es',x),'correct');
  assert.equal(grade(c,'p','play'),'wrong');
  assert.equal(grade(get('P00007'),'es','EL MAIZ'),'correct');
  assert.equal(grade(get('P00007'),'es','corn'),'correct');
  assert.equal(grade({...c,en:''},'es','play'),'wrong');
});
test('Missing acute gets one chance, typo resets the attempt',()=>{
  const c=get('P00006'),q=begin([c],'listen');
  submit(q,c,'karani');assert.equal(q.retries,1);assert.equal(q.feedback,null);
  submit(q,c,'karani');assert.equal(q.feedback,'wrong');
  typo(q);submit(q,c,'kárani');assert.equal(q.feedback,'correct');
});
test('Hard mode allows Spanish-only tracks with unambiguous prompts and never updates SRS',()=>{
  const data=structuredClone(demo);
  assert.equal(attachTracks(data.cards,'',{'P00001':{spa:'/audio/P00001_es.mp3'},P00002:{pair:'/audio/P00002_both.mp3'},P00006:{spa:'/audio/P00006_es.mp3'}}),3);
  data.cards.find(c=>c.id==='P00006').reverse=false;
  const v=makeModel(data);v.s.prefs.listen=true;
  assert.deepEqual(listeningPool(data.cards,v.clips,true).map(c=>c.id),['P00001']);
  assert.deepEqual(listeningPool(data.cards,v.clips).map(c=>c.id),['P00002']);
  const before=structuredClone(v.s);
  route(v,'hard');assert.match(render(v),/Play Spanish/);assert.match(render(v),/jugar/);assert.doesNotMatch(render(v),/ch’anani/);
  route(v,'submit','incorrect');assert.match(render(v),/Information/);
  route(v,'advance');assert.deepEqual(v.s,before);
  assert.match(render(v),/schedule is unchanged/);
});
test('Only approved spelling evidence gets numbered links',()=>{
  const v=makeModel(demo);v.visible=['P00021'];route(v,'word:P00021');
  const markup=render(v);
  for(const id of ['003-00003','D01-00013','D03-00003','D04-02253'])assert.ok(markup.includes('#source-'+id));
  assert.match(markup,/\[4\]/);assert.doesNotMatch(markup,/akámba/);
  assert.equal(grade(v.index.P00021,'p','akamba'),'correct');
  assert.equal(grade(v.index.P00021,'p','akámba'),'wrong');
});
test('An ordinary bilingual lesson still schedules a review after both directions',()=>{
  const s=fresh(),c=get('P00001'),q=begin([c],'lesson');
  submit(q,c,'play');advance(s,q,1);assert.deepEqual(s.progress,{});
  submit(q,c,"ch'anani");advance(s,q,1);assert.equal(s.progress[c.id].due,1+4*3600000);
});
test('Media manifest only accepts expected paths and a public HTTPS Worker',()=>{
  assert.throws(()=>audioOrigin('http://example.workers.dev'));
  assert.throws(()=>audioOrigin('https://example.workers.dev.fake.com'));
  const origin=audioOrigin('https://audio.example.workers.dev/tracks.json');
  const cards=structuredClone(demo.cards);
  assert.equal(attachTracks(cards,origin,{P00001:{pur:'/audio/P00001_pur.mp3',spa:'/audio/P00002_es.mp3'}}),1);
  assert.equal(cards[0].pur,origin+'/audio/P00001_pur.mp3');assert.equal(cards[0].spa,'');
});
test('Audio packer leaves source files and skips unrelated content, rejects duplicates',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'karani-'));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  const write=name=>writeFile(join(dir,name),'ID3_test_header');
  await write('P00001_ch-anani_es.mp3');await write('P00001_ch-anani_pur.mp3');await write('keys.json');
  const plan=await inventory(dir);assert.equal(plan.files.length,2);
  await stage(plan,join(dir,'out'));assert.deepEqual((await readdir(join(dir,'out','audio'))).sort(),['P00001_es.mp3','P00001_pur.mp3']);
  assert.equal(await readFile(join(dir,'P00001_ch-anani_es.mp3'),'utf8'),'ID3_test_header');
  await write('P00001_new-spelling_es.mp3');await assert.rejects(inventory(dir),/Duplicate/);
});
test('Google Sheets refresh accepts confirmed English and omits Revise, pending and unlisted spellings',async()=>{
  const row={'Word ID':'P00001','Base source':'003 Chamoreau','Review status':'Verified',Practice:'Both ways','Purhépecha':'sample',Spanish:'jugar','English definition':'to play','English confirmed?':'Unconfirmed','Alternative Purhépecha':'variation | pending'};
  const ans={'Word ID':'P00001',Language:'Purhépecha','Proposed answer':'variation',Decision:'Same + accept','Source entry IDs':'D01-9'};
  const load=async()=>fetchCourse({owner:true,test:true,user:'test'},async path=>({rows:path==='feed/vocabulary/0'?[row]:path==='feed/answers/0'?[ans,{...ans,'Proposed answer':'pending',Decision:'Pending'},{...ans,'Proposed answer':'unlisted'}]:[],more:false}));
  const a=await load();assert.equal(a.cards[0].confirmed,false);assert.deepEqual(a.cards[0].altP,['variation']);
  row['English confirmed?']='Confirmed';
  const b=await load();assert.equal(b.cards[0].confirmed,true);assert.equal(b.remote.test,true);
  row['English confirmed?']='Revise';assert.equal((await load()).cards[0].en,'');
});
test('Owner can preview a change, and changing the text blocks saving an old preview',async()=>{
  const v=makeModel({...demo,remote:{owner:true,configured:true,editing:true,test:true,at:Date.now()}});
  let draft='first',saves=0;
  const call=async path=>{if(path.endsWith('save'))saves++;return {items:[{id:'P00001',title:'sample',value:'',field:'Mnemonic',details:[]}],more:false}};
  const act=a=>edit(v,a,()=>draft,()=>render(v),call);
  await act('admin');assert.match(render(v),/Test spreadsheet/);await act('adminPreview');
  draft='revised';await act('adminSave');assert.equal(saves,0);
  await act('adminSave');assert.equal(saves,1);assert.match(render(v),/Only the test copy/);
});

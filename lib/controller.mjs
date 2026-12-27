import {cloudCourse,getTracks,attachTracks} from './remote.mjs';
import {edit} from './admin.mjs';
import {listeningPool,fresh,preferences,choose,eligible,begin,submit,advance,typo,audioMatch,audioKey,direct} from './study.mjs';
import {course,readWorkbook,manifest} from './workbook.mjs';
export const stateKey='purhepecha.learner.1';
const indexFor=cards=>Object.fromEntries(cards.map(c=>[c.id,c]));

export function loadState(obj,cards){
  if(obj?.version!==1||!obj.prefs||!obj.progress||!obj.notes||!Array.isArray(obj.history))throw Error('This file isn’t a study backup.');
  const prefs={...preferences(),...obj.prefs},idx=indexFor(cards);
  if(!Number.isInteger(prefs.batch)||prefs.batch<1||prefs.batch>10||!Number.isInteger(prefs.goal)||prefs.goal<1||prefs.goal>50||!Array.isArray(prefs.topics)||prefs.topics.some(x=>typeof x!=='string'))throw Error('Invalid study settings.');
  for(const [id,rec] of Object.entries(obj.progress)){
    if(!/^P\d+$/.test(id)||!Number.isInteger(rec?.level)||rec.level<0||rec.level>8||!Number.isFinite(rec.started)||(rec.due!==null&&!Number.isFinite(rec.due)))throw Error('Invalid progress record.');
  }
  if(Object.values(obj.notes).some(x=>typeof x!=='string')||obj.history.some(x=>!Array.isArray(x)))throw Error('Invalid notes or history.');
  const s={...fresh(),...obj,prefs};
  if(s.lesson&&(!s.lesson.ids?.length||!s.lesson.ids.every(k=>idx[k])||!s.lesson.ids[s.lesson.i]))s.lesson=null;
  const q=s.quiz;
  if(q&&(!Array.isArray(q.ids)||!q.ids.every(k=>idx[k])||!Array.isArray(q.queue)||!q.queue.every(([k,lang])=>idx[k]&&(lang==='p'?idx[k].reverse:idx[k].forward))||!q.queue.length))s.quiz=null;
  return s;
}
export function makeModel(data,s=fresh()){
  return {s,profiles:data.profiles||{},remote:data.remote,admin:null,cards:data.cards,counts:data.counts,index:indexFor(data.cards),now:Date.now(),page:'home',custom:false,tab:2,topic:'',stage:'',search:'',limit:45,clips:new Set(),free:null,freeActive:false};
}
export function route(v,action,value=''){
  const [key,...rest]=action.split(':'),arg=rest.join(':'),{cards,s,index,now}=v,p=s.prefs;
  const q=v.freeActive?v.free:s.quiz;
  const page=name=>{v.page=name;v.message='';v.expanded=false};
  const words=(topic='',stage='')=>{v.search='';v.topic=topic;v.stage=stage;v.limit=45;page('words')};
  const startLesson=()=>{
    if(s.quiz){v.freeActive=false;page('quiz');return}
    const ids=s.lesson?.ids||choose(cards,s,now).map(c=>c.id);
    if(!ids.length){page('home');v.message='There are no new words in this batch. You can adjust the daily limit in Settings.';return}
    s.lesson??={ids,i:0};v.tab=2;page('lesson');
  };
  const startQuiz=(batch,mode)=>{
    if(!batch.length)return;
    const session=begin(batch,mode);
    if(mode==='listen'){v.free=session;v.freeActive=true}
    else {s.quiz=session;v.freeActive=false;if(mode==='lesson')s.lesson=null}
    page('quiz');
  };
  switch(key){
    case 'go': if(arg==='words')words();else page(arg);break;
    case 'search':words();break;
    case 'dismiss':v.message='';break;
    case 'theme':p.dark=!p.dark;break;
    case 'topic':words(arg);break;
    case 'clearTopics':p.topics=[];break;
    case 'toggleTopic':p.topics=p.topics.includes(arg)?p.topics.filter(t=>t!==arg):[...p.topics,arg];break;
    case 'stage':words('',arg);break;
    case 'more':v.limit+=45;break;
    case 'word':
      v.returnPage=v.page;
      v.list=v.visible?.includes(arg)?v.visible:[arg];
      v.pos=v.list.indexOf(arg);page('detail');break;
    case 'return':page(v.returnPage||'home');break;
    case 'lesson':startLesson();break;
    case 'tab':v.tab=Number(arg);break;
    case 'next':case 'prev':{
      const step=key==='next'?1:-1;
      if(v.page==='lesson'){
        const i=s.lesson.i+step;
        if(i>=0&&i<s.lesson.ids.length){s.lesson.i=i;v.tab=2}
      }else if(v.page==='detail'&&v.list[v.pos+step])v.pos+=step;
      break;
    }
    case 'startQuiz':startQuiz(s.lesson.ids.map(k=>index[k]),'lesson');break;
    case 'review':if(!s.quiz){
      const due=eligible(cards,s,now);
      startQuiz(due.slice(0,Number(p.reviews)||due.length),'review');
    }break;
    case 'hard':case 'free':{
      if(!p.listen)break;
      const hard=key==='hard';const sounds=listeningPool(cards,v.clips,hard);
      for(let i=sounds.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[sounds[j],sounds[i]]=[sounds[i],sounds[j]]}
      if(v.free&&!!v.free.hard===hard){v.freeActive=true;page('quiz')}
      else if(sounds.length){startQuiz(sounds.slice(0,p.batch),'listen');v.free.hard=hard}
      else v.message=hard?'Add a Spanish-only recording for a word with a clear prompt.':'Add a recording first.';
      break;
    }
    case 'resume':v.freeActive=false;page('quiz');break;
    case 'submit':if(q?.queue.length)submit(q,index[q.queue[0][0]],value);break;
    case 'info':v.expanded=true;break;
    case 'typo':typo(q);v.expanded=false;break;
    case 'advance':
      advance(s,q,now);v.expanded=false;
      if(!q.queue.length){
        v.summary=q;
        if(v.freeActive)v.free=null;else s.quiz=null;
      }
      break;
    case 'finish':v.freeActive=false;v.summary=null;page('home');break;
    case 'setting':
      if(['topic','stage'].includes(arg)){v[arg]=value;v.limit=45}
      else{
        p[arg]=['goal','batch'].includes(arg)?Number(value):value;
        if(arg==='listen'&&!p.listen)v.free=null;
        if(['goal','batch','cap'].includes(arg))s.lesson=null;
      }
      break;
    case 'cancelImport':v.restore=v.pending=null;break;
    case 'restore':v.s=v.restore;v.restore=null;page('home');v.message='Progress restored.';break;
  }
  if(key==='clearTopics'||key==='toggleTopic')s.lesson=null;
  if(v.page!=='quiz'){v.summary=null;v.freeActive=false}
}
const audioStore='recordings',courseStore='catalog';
function database(suffix){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('purhepecha-private-v1'+suffix,1);
    open.onupgradeneeded=()=>{open.result.createObjectStore(audioStore);open.result.createObjectStore(courseStore)};
    open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
  });
}
function tx(db,table,mode,run){
  if(!db)return Promise.reject(Error('Local file storage is unavailable. Check browser permissions.'));
  return new Promise((resolve,reject)=>{
    const task=db.transaction(table,mode);
    const req=run(task.objectStore(table));
    task.oncomplete=()=>resolve(req?.result);
    task.onabort=task.onerror=()=>reject(task.error||Error('Storage unavailable'));
  });
}
function download(name,data,type){
  const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);
}
export function mount(root,data,render){
  const suffix=data.remote?'.'+data.remote.user:'',storeKey=stateKey+suffix,audioKeyURL='karani.audio'+suffix;
  let base=data.cards,linked,loading=false,trackRequest=0,attempt=0;
  let v=makeModel(data),db,playing,objectUrl,timer,disposed=false,started=false,blocked=false;
  const listeners=new AbortController(),$=selector=>root.querySelector(selector);
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:listeners.signal});
  const notify=msg=>{const box=$('#status');if(!box)return;box.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>box.textContent='',4500)};
  const save=()=>{
    if(blocked)return false;
    try{localStorage.setItem(storeKey,JSON.stringify(v.s));return true}
    catch{notify('Progress could not be saved. Export a backup from Settings.')}
  };
  const stop=()=>{playing?.pause();playing=null;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null};
  const draw=(reset=false,focus='')=>{
    if(disposed)return;
    render(v);
    document.documentElement.style.colorScheme=v.s.prefs.dark?'dark':'light';
    requestAnimationFrame(()=>{
      if(disposed)return;
      if(reset)window.scrollTo(0,0);
      const field=focus?$(focus):$('#answer');
      if(field){field.focus({preventScroll:true});if(field.id==='answer'&&field.value)field.setSelectionRange(field.value.length,field.value.length)}
    });
  };
  const error=e=>{v.message=e.message||'Could not complete that action.';draw(true)};
  function applyAudio(){
    v.cards=base.map(c=>({...c}));
    if(linked){
      const count=attachTracks(v.cards,linked.origin,linked.manifest);
      v.trackStatus=count+' shared tracks linked to this course.';
    }else v.trackStatus='';
    v.index=indexFor(v.cards);
  }
  async function connectAudio(url,persist=false){
    const req=++trackRequest,source=url||v.remote?.audio;
    try{
      const newTracks=source?await getTracks(source):null;
      if(disposed||req!==trackRequest)return;
      if(newTracks&&!attachTracks(base.map(c=>({id:c.id})),newTracks.origin,newTracks.manifest))throw Error('No matching tracks were found.');
      if(persist){
        if(url)localStorage.setItem(audioKeyURL,newTracks.origin);else localStorage.removeItem(audioKeyURL);
      }
      v.audioURL=url?newTracks.origin:'';linked=newTracks;applyAudio();
    }catch(e){
      if(req!==trackRequest)return;
      v.trackStatus='Could not load shared audio. '+e.message;
    }
    if(v.page==='listen')draw();
  }
  function idle(){return !v.s.quiz&&!v.s.lesson&&!v.free&&!v.restore&&!v.pending}
  async function sync(manual){
    if(!v.remote||loading)return;
    if(!idle()){if(manual)notify('Finish the current session before refreshing.');return}
    loading=true;attempt=Date.now();
    if(manual)notify('Refreshing the course…');
    try{
      const result=await cloudCourse(manual);
      if(disposed||!idle()||!['settings','home'].includes(v.page))return;
      if(result.remote.user!==v.remote.user){location.reload();return}
      const changed=result.remote.audio!==v.remote.audio;
      data=result;v.remote=result.remote;updateCourse(null);
      if(changed&&!v.audioURL)connectAudio('');
      if(manual)v.message='Course refreshed. Progress and personal notes have been kept.';
      draw();
    }catch(e){v.remote.stale=true;if(manual)error(e)}
    finally{loading=false}
  }
  function updateCourse(newData){
    const {cards,counts}=newData||data;
    v.profiles=(newData||data).profiles||{};base=cards;applyAudio();v.counts=counts;v.custom=!!newData;
    v.pending=null;v.free=null;v.freeActive=false;
    v.s.quiz=null;v.s.lesson=null;
    v.s.prefs.topics=v.s.prefs.topics.filter(t=>cards.some(c=>c.topic===t));
  }
  async function files(el){
    const kind=el.dataset.file,chosen=[...el.files],f=chosen[0];
    if(!f)return;
    el.value='';
    if(kind==='workbook'&&v.remote)throw Error('The shared course comes from Google Sheets.');
    if(kind==='workbook'){
      notify('Reading the workbook on this device…');
      const book=await readWorkbook(new Uint8Array(await f.arrayBuffer()));
      v.pending=course(book,data.map);v.restore=null;v.page='settings';draw();
    }else if(kind==='backup'){
      v.restore=loadState(JSON.parse(await f.text()),v.cards);v.pending=null;v.page='settings';draw();
    }else{
      const pairs=new Map(),unmatched=[];
      for(const clip of chosen){
        if(!clip.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|ogg|flac|opus|aac|webm)$/i.test(clip.name)){unmatched.push(clip.name);continue}
        const keys=kind==='audio'?audioMatch(v.cards,clip.name):[kind];
        if(!keys.length)unmatched.push(clip.name);
        for(const key of keys){
          if(pairs.has(key))throw Error('Two recordings match '+key+'. Select one version per track.');
          pairs.set(key,clip);
        }
      }
      if(pairs.size){
        await tx(db,audioStore,'readwrite',store=>{for(const [k,clip] of pairs)store.put(clip,k)});
        for(const k of pairs.keys())v.clips.add(k);
      }
      const msg=pairs.size+' local tracks linked.'+(unmatched.length?' Unmatched ('+unmatched.length+'): '+unmatched.slice(0,3).join(', ')+'. Attach them individually in Reading.':'');
      draw();notify(msg);
      if(unmatched.length){v.message=msg;draw(true)}
    }
  }
  async function play(action){
    const [,id,k]=action.split(':'),key=id+':'+k;
    stop();
    const clip=v.clips.has(key)?await tx(db,audioStore,'readonly',store=>store.get(key)):null;
    const url=clip?(objectUrl=URL.createObjectURL(clip)):v.index[id]?.[k];
    if(!clip&&!direct(url))throw Error('Link a recording to this word in Reading.');
    const player=new Audio(url);playing=player;
    player.onerror=()=>notify('Recording unavailable. Check the file or attach a local copy.');
    await player.play().catch(()=>notify('Playback failed. Check the link or attach a local recording.'));
    $('#answer')?.focus({preventScroll:true});
  }
  async function perform(action,raw){
    if(!started)return;
    v.now=Date.now();
    const [key,arg]=action.split(':');
    if(key.startsWith('admin')){await edit(v,action,sel=>$(sel)?.value,draw);return}
    if(key==='sync'){await sync(true);return}
    if(key==='audioLink'||key==='audioClear'){await connectAudio(key==='audioLink'?$('#audioUrl').value.trim():'',true);return}
    if(v.remote&&['apply','restoreDefault'].includes(key))return;
    if(key==='play'){await play(action);return}
    if(key==='char'){
      const f=$('#answer');f.setRangeText(arg,f.selectionStart,f.selectionEnd,'end');f.focus();return;
    }
    if(action==='labels'){download('Purhepecha_audio.tsv',manifest(v.cards),'text/tab-separated-values');return}
    if(action==='export'){download('Purhepecha_progress.json',JSON.stringify(v.s,null,2),'application/json');return}
    if(action==='apply'||action==='restoreDefault'){
      const incoming=action==='apply'?v.pending:null;
      if(!incoming&&!confirm('Use the bundled course again? Notes and progress will stay. An unfinished session will close.'))return;
      await tx(db,courseStore,'readwrite',store=>incoming?store.put(incoming,'current'):store.delete('current'));
      updateCourse(incoming);v.message='Course updated. Progress and personal notes have been kept.';
    }
    if(key==='word'){
      v.visible=Array.from(root.querySelectorAll('[data-action^="word:"]'),el=>el.dataset.action.slice(5));
    }
    const old=v.page;
    if(action==='restore')blocked=false;
    if(key==='theme'&&$('#answer'))(v.freeActive?v.free:v.s.quiz).attempt=$('#answer').value;
    route(v,action,raw);save();
    if(action!=='info'&&key!=='theme')stop();
    draw(old!==v.page||['next','prev','advance','typo'].includes(key),key==='search'?'#search':'');
    if(v.freeActive&&v.free?.hard&&!v.free.feedback&&['hard','advance'].includes(key))await play('play:'+v.free.queue[0][0]+':spa');
  }
  const run=(a,x)=>perform(a,x).catch(error);
  on(root,'click',e=>{
    const node=e.target.closest('[data-action]');if(node)run(node.dataset.action);
  });
  on(root,'submit',e=>{e.preventDefault();if(e.target.id==='adminSearch')run('adminSearch');if(e.target.id==='audioUrlForm')run('audioLink');if(e.target.id==='answerform')run('submit',$('#answer').value)});
  on(root,'change',e=>{
    const el=e.target,at=el.dataset;
    if(at.file)files(el).catch(error);
    if(at.setting)run('setting:'+at.setting,el.type==='checkbox'?el.checked:el.value);
    if(at.topic)run('toggleTopic:'+at.topic);
  });
  on(root,'input',e=>{
    if(e.target.dataset.note){
      const id=e.target.dataset.note;
      v.s.notes[id]=e.target.value;const saved=save();
      const status=$('.note-status');if(status)status.textContent=saved?'Saved on this device':'Local saving unavailable';
    }
    if(e.target.id==='search'){
      const pos=e.target.selectionStart;
      v.search=e.target.value;v.limit=45;draw(false,'#search');
      requestAnimationFrame(()=>$('#search')?.setSelectionRange(pos,pos));
    }
  });
  on(window,'keydown',e=>{
    if(e.target.closest('input,textarea,select,[contenteditable]')||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    if(e.key==='Escape'&&v.page!=='home'){run(v.page==='detail'?'return':'go:home');return}
    if(e.key==='Enter'&&v.page==='quiz'&&$('.feedback')&&!e.target.closest('button,a')){e.preventDefault();run('advance')}
    if(['lesson','detail'].includes(v.page)&&['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();run(e.key==='ArrowRight'?'next':'prev');
    }
  });
  const refresh=setInterval(()=>{if(['home','schedule'].includes(v.page)){v.now=Date.now();draw();
    if(v.remote&&v.page==='home'&&!document.hidden&&v.now-Math.max(attempt,v.remote.at)>=240000)sync(false);
  }},60000);
  (async()=>{
    try{
      db=await database(suffix);if(disposed){db.close();return}
      const stored=await tx(db,courseStore,'readonly',store=>store.get('current'));
      if(stored&&!v.remote)updateCourse(stored);
      v.clips=new Set(await tx(db,audioStore,'readonly',store=>store.getAllKeys()));
    }catch{v.message='Local file storage is disabled. Workbook and recording imports need browser storage.'}
    if(disposed)return;
    try{
      const raw=localStorage.getItem(storeKey);if(raw)v.s=loadState(JSON.parse(raw),v.cards);
    }catch{blocked=true;v.message='Existing progress could not be loaded. Saving is paused to protect it. Restore a backup from Settings.'}
    try{v.audioURL=localStorage.getItem(audioKeyURL)||''}catch{}
    started=true;draw();
    if(v.audioURL||v.remote?.audio)connectAudio(v.audioURL);
  })().catch(error);
  return ()=>{disposed=true;clearInterval(refresh);clearTimeout(timer);listeners.abort();stop();db?.close()};
}

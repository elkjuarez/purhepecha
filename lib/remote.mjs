import {course} from './workbook.mjs';
export function audioOrigin(raw){
  const a=new URL(raw.trim());
  if(a.protocol!=='https:'||a.username||a.password||a.port||!a.hostname.endsWith('.workers.dev'))throw Error('Enter the HTTPS address of your audio Worker on workers.dev.');
  return a.origin;
}
export function attachTracks(cards,origin,manifest){
  let count=0;
  for(const c of cards){
    const slots=manifest?.[c.id];
    for(const [track,suffix] of [['spa','es'],['pur','pur'],['pair','both']]){
      const path='/audio/'+c.id+'_'+suffix+'.mp3';
      if(slots?.[track]===path){c[track]=origin+path;count++}
    }
  }
  return count;
}
export async function getTracks(raw){
  const origin=audioOrigin(raw);
  const r=await fetch(origin+'/tracks.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Could not load tracks.json. Check the public audio address.');
  return {origin,manifest:await r.json()};
}
export async function requestJSON(path,body){
  const response=await fetch('/api/'+path,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(30000),
    ...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Karani':'admin'},body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'Course unavailable. Check your sign-in and connection.');
  return data;
}
export async function fetchCourse(status,call=requestJSON){
  const read=async(kind)=>{
    const rows=[];let hold=0,unsafe=0;
    for(let page=0;page<150;page++){
      const part=await call('feed/'+kind+'/'+page);
      rows.push(...part.rows);hold+=part.hold||0;unsafe+=part.unsafe||0;
      if(!part.more)return {rows,hold,unsafe};
    }
    throw Error('Sheet exceeds configured page count.');
  };
  const [v,a,sources]=await Promise.all(['vocabulary','answers','profiles'].map(read));
  const map=status.map||{};
  const result=course({Vocabulary:v.rows,Answers:a.rows,'Source profiles':sources.rows},map);
  result.counts.hold+=v.hold;result.counts.source+=v.hold+v.unsafe;result.counts.unsafe+=v.unsafe;
  return {...result,map,remote:{owner:status.owner,test:status.test,configured:status.configured,at:Date.now(),user:status.user,audio:status.audio,editing:status.editing}};
}
export async function cloudCourse(force=false){
  const status=await requestJSON('session');
  if(!status.user)throw Error('Access sign-in required.');
  const key='karani.feed.2.'+status.user;
  let last;
  try{last=JSON.parse(localStorage.getItem(key))}catch{}
  const valid=last?.cards?.length&&last.remote?.user===status.user;
  const restore=stale=>({...last,remote:{...last.remote,owner:status.owner,test:status.test,configured:status.configured,editing:status.editing,audio:status.audio,stale}});
  if(!force&&valid&&Date.now()-last.remote.at<240000)return restore(false);
  try{
    const fresh=await fetchCourse(status,path=>requestJSON(path+(force&&status.owner?'?fresh=1':'')));
    try{localStorage.setItem(key,JSON.stringify(fresh))}catch{}
    return fresh;
  }catch(err){
    if(valid&&!force)return restore(true);
    throw err;
  }
}

import {norm} from './workbook.mjs';

export const stages=['Kernel','Sprout','Stalk','Husk','Harvest'];
export const labels=['tsikípu','purhíkuni','súnba / kutúkua','xanini','p’ikuntskua'];
export const waits=[4,8,23,47,167,335,719,2879];
export const group=level=>level<4?0:level<6?1:level-4;
export const dateKey=(now=Date.now())=>{
  const d=new Date(now);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
};
export const defaults=['Games and play','Animals','Food and cooking','Plants and agriculture'];
export const preferences=()=>({goal:10,cap:true,batch:5,reviews:'All due',english:true,dark:false,native:false,mn:'Both',listen:false,topics:[...defaults]});
export const fresh=()=>({version:1,prefs:preferences(),progress:{},notes:{},quiz:null,history:[],days:{},lesson:null});
export const belongs=(c,t)=>c.topic===t||c.other.includes(t);
export const describe=(s,i)=>s.prefs.native?labels[i]:stages[i];
export const learnedToday=(s,now)=>Object.values(s.progress).filter(v=>dateKey(v.started)===dateKey(now)).length;
export const eligible=(cards,s,now=Date.now())=>cards.filter(c=>s.progress[c.id]?.due!=null&&s.progress[c.id].due<=now&&(c.forward||c.reverse)).sort((x,y)=>s.progress[x.id].due-s.progress[y.id].due);
export function streak(s,now){
  let d=new Date(now),n=0;
  if(!s.days[dateKey(d)])d.setDate(d.getDate()-1);
  while(s.days[dateKey(d)]){n++;d.setDate(d.getDate()-1)}
  return n;
}
function rank(c){
  if(c.core)return c.core;
  return (c.check?100000:0)+(c.order||((c.starter?200:500)+({First:0,Next:50,Later:100}[c.priority]||0)+c.difficulty));
}
export function levelInfo(cards,s,topic){
  const all=cards.filter(c=>belongs(c,topic)).sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
  let start=0;
  const hit=c=>s.progress[c.id]?.milestone;
  while(all.length>start+10 && all.slice(start,start+10).filter(hit).length>=9)start+=10;
  const items=all.slice(start,start+10);
  return {all,items,available:all.slice(0,start+10),level:start/10+1,done:items.filter(hit).length,
    touched:all.filter(c=>s.progress[c.id]).length,lit:all.filter(hit).length};
}
export function choose(cards,s,now=Date.now()){
  const {prefs:p,progress}=s, batch=Math.min(p.batch,p.cap?Math.max(0,p.goal-learnedToday(s,now)):p.batch);
  if(!batch)return [];
  const pool=cards.filter(c=>!progress[c.id]&&(c.forward||c.reverse)).sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
  const lookup=new Map(pool.map(c=>[c.id,c]));
  const chosen=[], used=new Set(),recent=new Set(s.history.at(-1)||[]);
  const family=c=>c.earlier||c.id;
  for(const c of cards)if(recent.has(c.id))recent.add(family(c));
  function add(c){chosen.push(c);used.add(c.id)}
  const core=pool.filter(c=>c.core);
  for(const c of core.filter(c=>c.core<=5).slice(0,batch))add(c);
  if(!chosen.length&&core.length)add(core[0]);
  const paths=p.topics.length?p.topics:[...new Set(cards.map(c=>c.topic))];
  const open=paths.map(t=>new Set(levelInfo(cards,s,t).available.map(c=>c.id)));
  const samePath=paths.join()===defaults.join();
  const safe=c=>!used.has(c.id)&&!chosen.some(x=>norm(x.p)===norm(c.p)||norm(x.es)===norm(c.es));
  const spaced=c=>safe(c)&&!recent.has(family(c))&&!chosen.some(x=>family(x)===family(c));
  let offset=(!samePath || p.batch!==5)?Math.max(0,s.history.length-1)*Math.max(1,batch-1):0;
  // The curated starter path has deliberate gaps between family members.
  if(samePath && p.batch===5){
    for(const c of pool.filter(c=>c.order>0&&!c.core)){
      if(chosen.length===batch)break;
      if(spaced(c)&&(!c.earlier||!lookup.has(c.earlier)))add(c);
    }
  }
  for(let round=0;chosen.length<batch&&round<paths.length*batch;round++){
    const i=(offset+round)%paths.length;
    const list=pool.filter(c=>!c.core&&belongs(c,paths[i])&&spaced(c));
    const active=list.filter(c=>open[i].has(c.id));
    const prefer=active.length?active:list;
    const picked=prefer.find(c=>c.earlier&&progress[c.earlier]?.successes>0)||
      prefer.find(c=>!chosen.some(x=>x.theme===c.theme))||prefer[0];
    if(picked){
      const base=lookup.get(picked.earlier);
      if(!base||spaced(base))add(base||picked);
    }
  }
  // Relax topic and family spacing if the chosen topics run out. No root gate.
  for(const predicate of [spaced,safe]){
    for(const c of pool){
      if(chosen.length===batch)break;
      if(predicate(c)){
        const base=lookup.get(c.earlier);
        if(base&&!used.has(base.id)){if(predicate(base))add(base)}
        else add(c);
      }
    }
  }
  return chosen;
}
const stripAcute=s=>s.normalize('NFD').replace(/\u0301/g,'').normalize('NFC');
const spanish=s=>stripAcute(norm(s)).replace(/[¿?¡!.;,:"“”]+/g,'').replace(/^(?:el|la|los|las|un|una|unos|unas)\s+/,'').replace(/\s+/g,' ').trim();
const english=s=>norm(s).replace(/[?!.]+$/,'').replace(/^(?:to|the|an|a)\s+/,'').trim();
export function englishAnswers(c){
  if(!c.en)return [];
  const aliases=[];
  for(const sense of c.en.split(/[|;,]/)){
    aliases.push(sense,sense.replace(/\([^)]*\)/g,''));
    // Parentheses also contain usage cues. Only explicitly known equivalents are aliases.
    if(norm(sense)==='maize (corn)')aliases.push('corn');
    if(norm(sense)==='maguey (agave)')aliases.push('agave');
  }
  return [...new Set(aliases.map(english).filter(Boolean))];
}
export function canPlay(c,track,clips){return clips.has(audioKey(c,track))||direct(c[track])}
export function listeningPool(cards,clips,hard=false){
  return cards.filter(c=>hard?c.reverse&&canPlay(c,'spa',clips):canPlay(c,'pur',clips)||canPlay(c,'pair',clips));
}
export function grade(c,lang,raw,retried=false){
  const x=norm(raw);if(!x)return 'empty';
  if(lang==='es'){
    const cleaned=spanish(x);
    const matches=[c.es,...c.altES].flatMap(v=>[v,v.replace(/\([^)]*\)/g,'')]).map(spanish);
    return (cleaned&&matches.includes(cleaned))||englishAnswers(c).includes(english(x))?'correct':'wrong';
  }
  const expected=[c.p,...c.altP].map(norm);
  if(expected.includes(x))return 'correct';
  // A missing stress mark gets one retry. An extra mark is not a missing one.
  if(!retried&&expected.some(v=>{
    const form=[...v],candidate=[...x];
    return form.length===candidate.length && form.every((letter,i)=>candidate[i]===letter||candidate[i]===stripAcute(letter));
  }))return 'accent';
  return 'wrong';
}
export function begin(cards,mode){
  const one=cards.filter(c=>c.forward).map(c=>[c.id,'es']);
  const two=cards.filter(c=>c.reverse).map(c=>[c.id,'p']);
  return {ids:cards.map(c=>c.id),queue:mode==='listen'?cards.map(c=>[c.id,'p']):[...one,...two],
    mode,missed:{},done:[],retries:0,feedback:null,attempt:'',history:[]};
}
export function submit(q,c,value){
  if(q.feedback)return;
  const result=grade(c,q.queue[0][1],value,q.retries>0);
  q.attempt=value;q.notice='';
  if(result==='empty'){q.notice='Enter an answer first.';return}
  if(result==='accent'){q.notice='Check the stress accent. Try once more without a penalty.';q.retries++;return}
  q.feedback=result;
}
export function typo(q){
  if(q.feedback==='wrong'){
    q.attempt='';q.feedback=null;q.retries=0;q.notice='Try again. The typo won’t count.';
  }
}
export function advance(s,q,now=Date.now()){
  if(!q.feedback)return;
  const [id,lang]=q.queue.shift(),miss=q.feedback==='wrong';
  q.history.push({id,lang,miss});
  q.attempt='';q.feedback=null;q.retries=0;q.notice='';
  if(miss)q.missed[id]=(q.missed[id]||0)+1;
  if(q.mode==='listen'){q.done.push(id);return}
  if(miss){q.queue.push([id,lang]);return}
  if(q.queue.some(x=>x[0]===id))return;
  const old=s.progress[id],lesson=q.mode==='lesson',bad=!!q.missed[id];
  const level=lesson?0:bad?Math.max(0,old.level-(old.level>=4?2:1)):Math.min(8,old.level+1);
  s.progress[id]={level,due:level===8?null:now+waits[level]*3600000,started:old?.started||now,
    milestone:!!old?.milestone||level>=4,successes:(old?.successes||0)+Number(!lesson&&!bad),
    reviews:(old?.reviews||0)+Number(!lesson),last:now,
    meaning:(old?.meaning||0)+Number(q.history.some(x=>x.id===id&&x.lang==='es'&&!x.miss)),
    spelling:(old?.spelling||0)+Number(q.history.some(x=>x.id===id&&x.lang==='p'&&!x.miss))};
  s.days[dateKey(now)]=true;
  q.done.push(id);
  if(!q.queue.length&&lesson)s.history=[...s.history,q.ids].slice(-1200);
}
export function audioKey(c,kind){return c.id+':'+kind}
export const direct=url=>/^\/audio\/[A-Za-z0-9%_.-]+$/.test(url)||/^https:\/\//i.test(url)&&!/^https:\/\/(drive|docs)\.google\.com\//i.test(url);
export function audioMatch(cards,name){
  const lower=name.toLowerCase().normalize('NFC'), bare=lower.replace(/\.[^.]+$/,'');
  const find=(v)=>!!v&&!/^https?:/i.test(v)&&v.split('/').at(-1).toLowerCase().normalize('NFC')===lower;
  const kinds=['pur','spa','pair'];
  const mapped=cards.flatMap(c=>kinds.filter(k=>find(c[k])).map(k=>audioKey(c,k)));
  if(mapped.length)return mapped;
  const drive=cards.filter(c=>c.pair?.match(/[?&]id=([A-Za-z0-9_-]+)/)?.[1]===name.replace(/\.[^.]+$/,''));
  if(drive.length)return drive.map(c=>audioKey(c,'pair'));
  const kind=/(?:^|[-_.])(pur|pua|purhe)$/.test(bare)?'pur':/(?:^|[-_.])(es|spa)$/.test(bare)?'spa':'pair';
  return cards.filter(c=>[c.id,c.base,c.original].some(v=>v&&(bare===v.toLowerCase()||bare.startsWith(v.toLowerCase()+'_')||bare.startsWith(v.toLowerCase()+'-')))).map(c=>audioKey(c,kind));
}

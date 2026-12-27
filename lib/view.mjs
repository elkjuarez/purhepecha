import {editor} from './admin.mjs';
import {norm, fileStem} from './workbook.mjs';
import {listeningPool,stages,labels,group,streak,describe,learnedToday,eligible,choose,levelInfo,belongs,direct,audioKey} from './study.mjs';
import {icon} from './icons.mjs';

const time=(ms,now)=>ms<=now?'Due now':new Date(ms).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const artName=x=>'/art/'+x+'.svg';
export function view(h,v){
  const {s,cards,index,page,now,clips}=v,p=s.prefs;
  const b=(action,cl,...content)=>h('button',{'data-action':action,className:cl,type:'button'},...content);
  const ico=(name,n)=>icon(h,name,n);
  const ib=(action,name,label,cl='icon',size=21)=>h('button',{type:'button','data-action':action,title:label,'aria-label':label,className:cl},ico(name,size));
  const img=(name,cl)=>h('img',{src:artName(name),alt:'',className:cl});
  const div=(cl,...kids)=>h('div',{className:cl},...kids);
  const span=(cl,...kids)=>h('span',{className:cl},...kids);
  const sub=(...kids)=>h('p',{className:'muted'},...kids);
  const title=t=>h('h1',null,t),head=t=>h('h2',null,t),label=t=>h('h3',null,t);
  const top=(t,...right)=>div('flex between',head(t),...right);
  const primary=(a,t)=>b(a,'btn primary',t),secondary=(a,t)=>b(a,'btn quiet',t);
  const link=(a,...t)=>b(a,'link',...t);
  const text=(t)=>h('p',null,t);
  const option=(val,name)=>h('option',{value:String(val)},name);
  const pick=(key,value,choices)=>h('select',{'data-setting':key,defaultValue:String(value),'aria-label':key},
    ...choices.map(item=>Array.isArray(item)?option(...item):option(item,item)));
  const file=(key,accept,name,multi=false)=>h('label',{className:'btn quiet file'},ico('plus',17),name,h('input',{type:'file',accept,multiple:multi,'data-file':key}));
  const toggle=(key,t,detail)=>h('label',{className:'setting'},div('',label(t),detail&&sub(detail)),h('input',{className:'switch','data-setting':key,type:'checkbox',defaultChecked:p[key],role:'switch'}));
  const pref=(key,name,opts,note='')=>div('setting',div('',label(name),note&&sub(note)),pick(key,p[key],opts));
  const panel=(...kids)=>div('panel',...kids);
  const bar=(n,total)=>h('progress',{max:Math.max(1,total),value:n,'aria-label':n+' of '+total});
  const due=eligible(cards,s,now);
  const inProgress=cards.filter(c=>s.progress[c.id]);
  const scheduled=inProgress.filter(c=>s.progress[c.id].due!=null).sort((a,b)=>s.progress[a.id].due-s.progress[b.id].due);
  const topics=[...new Set(cards.map(c=>c.topic))].sort();
  const today=learnedToday(s,now);
  const lesson=v.s.lesson;
  const nextCards=()=>lesson?lesson.ids.map(id=>index[id]):choose(cards,s,now);
  const byStage=i=>inProgress.filter(c=>group(s.progress[c.id].level)===i);
  const topicIcon=t=>({'Games and play':'games',Animals:'paw','Food and cooking':'food','Plants and agriculture':'leaf'}[t]||'layers');
  const topicBox=t=>span('topic-icon '+topicIcon(t),ico(topicIcon(t),21));
  const stageArt=i=>img('stage'+i,'stagepic');
  const stageLabel=c=>s.progress[c.id]?describe(s,group(s.progress[c.id].level)):'New';
  const nav=(a,i,t)=>b('go:'+a,'navitem '+((page===a||a==='home'&&['lesson','quiz','listen','schedule','progress'].includes(page))?'active':''),ico(i,18),t);
  const header=h('header',null,div('nav wrap',b('go:home','brand',img('logo','logo'),'Karani'),
    h('nav',{'aria-label':'Main'},nav('home','dashboard','Dashboard'),nav('topics','layers','Topics'),nav('words','vocab','Vocabulary')),
    div('flex tools',ib('search','search','Search vocabulary'),ib('theme',p.dark?'sun':'moon',p.dark?'Use light theme':'Use dark theme'),ib('go:settings','gear','Settings',page==='settings'?'icon current':'icon'))));
  function wordLine(c,detail=c.theme,tail='',act='word:'){
    return b(act+c.id,'wordrow',span('headword',c.p),span('translation',c.es),span('meta',detail),tail,ico('next',16));
  }
  function dashboard(){
    const items=nextCards(),n=p.cap?Math.min(Math.max(0,p.goal-today),cards.length-inProgress.length):items.length;
    const pending=s.quiz,paused=pending?.mode==='lesson',toReview=pending?.mode==='review';
    const selected=p.topics.length?p.topics:topics;
    const card=(cl,key,name,stat,unit,act,cta)=>div('tile '+cl,
      img(cl,'scene'),div('tilebody',div('tile-title',ico(key,24),name),
      stat!=null?div('tile-stat',h('strong',null,stat),unit):
      div('sound',div('wave',...[9,17,26,15,31,19,12,28,39,23,12,21,12,6].map(n=>h('i',{style:{height:n+'px'}}))),unit),
      b(act,'btn tilebtn',cta)));
    return div('dashboard',
      div('pagehead',div('',title('Today’s practice'),div('date',ico('calendar',16),new Date(now).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}),streak(s,now)>0&&span('streak',' · '+streak(s,now)+' day streak'))),
        b('go:settings','goal',span('flex between',span('flex',ico('target',17),'Daily goal'),h('b',null,p.cap?today+' / '+p.goal:today+' new')),p.cap&&bar(Math.min(today,p.goal),p.goal))),
      div('tiles',
        card('lessons','book','Lessons',paused?pending.ids.length-pending.done.length:n,p.cap?'new words':'next batch',pending?'resume':items.length?'lesson':'go:words',paused?'Resume quiz':pending?'Resume review':lesson?'Resume lesson':items.length?'Start lesson':'Browse words'),
        card('reviews','review','Reviews',due.length,'due now',toReview?'resume':due.length&&!pending?'review':'go:schedule',toReview?'Resume review':due.length&&!pending?'Start reviews':'View schedule'),
        card('listening','listen','Listening',null,p.listen?'Free practice':'Optional practice','go:listen',p.listen?'Practice':'Open listening')),
      div('sectiontitle',div('flex',head('Word progress'),ib('go:progress','info','How stages work','tiny',17)),span('meta',inProgress.length+' of '+cards.length+' started')),
      div('stages',...stages.map((name,i)=>b('stage:'+i,'stage',stageArt(i),div('',span('stage-name',describe(s,i)),h('strong',null,byStage(i).length))))),
      div('lower',panel(top(pending?'In progress':lesson?'Current lesson':'Next lesson',link('go:words','All words')),
        pending?div('starter',text(pending.done.length+' of '+pending.ids.length+' words complete'),primary('resume',paused?'Resume quiz':'Resume reviews')):
        items.length?div('rows',...items.map(c=>wordLine(c,c.core?'Foundation':c.topic))):
        div('starter',label(inProgress.length===cards.length?'All words introduced':'Daily goal reached'),sub('You can still review due words and browse vocabulary.'))),
      panel(top('My topics',link('go:topics',ico('edit',15),'Edit topics')),
        div('rows',...selected.slice(0,4).map(t=>{
          const info=levelInfo(cards,s,t);
          return b('topic:'+t,'topicrow',topicBox(t),div('fill',div('flex between',span('topicname',t),span('meta',info.touched+' / '+info.all.length)),bar(info.touched,info.all.length)));
        })),selected.length>4&&link('go:topics','See all '+selected.length+' topics'))));
  }
  function topicPage(){
    const sel=p.topics;
    return div('standard',div('pagehead',title('Topics'),primary('go:home','Done')),
      sub('The first five words are shared. Choose topics for the lessons that follow. Your existing reviews stay on schedule.'),
      div('sectiontitle',label(sel.length?sel.length+' selected':'All topics in rotation'),link('clearTopics','Use all topics')),
      div('topicgrid',...topics.map(t=>{
        const m=levelInfo(cards,s,t);
        return div('panel topiccard'+(sel.includes(t)?' selected':''),
          h('label',{className:'flex'},topicBox(t),h('b',{className:'fill'},t),h('input',{type:'checkbox','aria-label':t,'data-topic':t,defaultChecked:sel.includes(t)})),
          div('flex between',span('meta',m.touched+' of '+m.all.length+' started'),link('topic:'+t,'View words')),
          bar(m.touched,m.all.length),
          div('meta','Level '+m.level+' · '+m.done+' / '+m.items.length+' reached '+describe(s,1)+(m.lit===m.all.length?' ★':'')));
      })));
  }
  const back=(act,t)=>b(act,'back',ico('prev',16),t);
  function vocabulary(){
    const x=norm(v.search);
    let result=cards.filter(c=>(!v.topic||belongs(c,v.topic))&&
        (!v.stage||(v.stage==='new'?!s.progress[c.id]:group(s.progress[c.id]?.level)===+v.stage&&!!s.progress[c.id]))&&
        (!x||[c.id,c.p,c.es,c.en,c.theme,c.topic,...c.altES,...c.altP].some(t=>norm(t).includes(x))));
    const more=result.length>v.limit;
    return div('standard',div('pagehead',title('Vocabulary'),span('meta',result.length+' words')),
      div('filters',div('search',ico('search'),h('input',{id:'search',type:'search',placeholder:'Search a word, meaning or ID…','aria-label':'Search words',defaultValue:v.search})),
        pick('topic',v.topic,[['','All topics'],...topics]),pick('stage',v.stage,[['','All stages'],['new','New'],...stages.map((_,i)=>[i,describe(s,i)])])),
      v.topic&&div('sectiontitle',label(v.topic),link('go:topics','Choose topics')),
      panel(result.length?div('rows',...result.slice(0,v.limit).map(c=>wordLine(c,c.topic,span('chip',stageLabel(c))))):div('empty',head('No matching words'),sub('Try another stage, topic or spelling.'),link('go:words','Clear filters'))),
      more&&div('centerbuttons',secondary('more','Show more')));
  }
  function settings(){
    return div('standard narrow',div('pagehead',title('Settings'),primary('go:home','Done')),
      panel(head('Daily practice'),toggle('cap','Limit new words','Scheduled reviews are always available.'),
        p.cap&&pref('goal','New words per day',[1,3,5,10,15,20,25,30,40,50]),pref('batch','Words per lesson',[1,2,3,4,5,6,8,10]),
        pref('reviews','Words per review session',['All due',5,10,20,30,50],'Remaining words stay due.'),
        toggle('listen','Optional listening','Transcribe recordings without changing review dates.'),
        div('setting',label('Recordings'),link('go:listen','Manage audio'))),
      panel(head('Appearance and language'),toggle('dark','Dark theme','Muted colors in dark mode and brighter colors in light mode.'),
        toggle('native','Purhépecha stage names','Exercises stay in Spanish and Purhépecha.'),
        toggle('english','Show English definitions','Meaning answers accept Spanish and English. Unconfirmed definitions are marked provisional.'),
        pref('mn','Mnemonic language',['Both','English','Spanish'],'Untagged notes remain visible in every setting.')),
      panel(head('My course'),sub(cards.length+' practice words · '+v.counts.hold+' on hold · '+cards.filter(c=>!c.reverse).length+' reverse prompts paused'),
        v.remote?div('syncbox',sub(v.remote.stale?'Showing the last saved course.':'Google Sheets · '+new Date(v.remote.at).toLocaleString()),div('actions',secondary('sync','Refresh course'),v.remote.owner&&primary('admin','Open editor'))):div('',sub('Choose a newer master workbook to update this browser. Word IDs keep progress and personal notes together.'),
        div('actions',file('workbook','.xlsx','Import workbook'),v.custom&&secondary('restoreDefault','Use bundled course'))),
        v.pending&&div('notice',label('Review import'),text(v.pending.cards.length+' eligible words. '+Object.keys(s.progress).filter(id=>!v.pending.cards.some(c=>c.id===id)).length+' progress records will be retained offline. An unfinished session will close.'),
          div('actions',primary('apply','Use workbook'),secondary('cancelImport','Cancel'))),
        label('Back up this browser'),sub('The backup includes notes, settings and progress. Keep your audio files and workbook separately.'),
        div('actions',secondary('export','Export progress'),file('backup','.json','Restore progress')),
        v.restore&&div('notice',text('Replace the current progress with this backup of '+Object.keys(v.restore.progress).length+' words?'),div('actions',primary('restore','Restore backup'),secondary('cancelImport','Cancel')))));
  }
  function schedule(){
    return div('standard narrow',back('go:home','Dashboard'),div('pagehead',title('Review schedule'),due.length>0&&primary(s.quiz?'resume':'review',s.quiz?'Resume study':'Start reviews')),
      panel(scheduled.length?div('rows',...scheduled.map(c=>wordLine(c,time(s.progress[c.id].due,now)))):div('empty',stageArt(0),head('No reviews scheduled'),sub('Pass a lesson quiz to schedule your first review four hours later.'),primary(s.quiz?'resume':'lesson',s.quiz?'Resume study':'Go to lessons'))));
  }
  function progress(){
    const notes=['4h · 8h · 23h · 47h','167h · 335h','719h','2,879h','No more scheduled reviews'];
    return div('standard narrow',back('go:home','Dashboard'),title('Word progress'),
      sub('A word enters '+describe(s,0)+' after the lesson quiz. A clean scheduled review moves it up one step. Errors move it back one step early on and two from '+describe(s,1)+' onward.'),
      panel(...stages.map((t,i)=>b('stage:'+i,'progressline',stageArt(i),div('fill',label(t+' · '+labels[i]),sub(notes[i])),span('',byStage(i).length),ico('next',16)))),
      sub('A word keeps its topic milestone once it reaches '+describe(s,1)+'. At nine of ten milestones the next level opens. You can explore ahead at any time.'));
  }
  const canPlay=(c,k)=>clips.has(audioKey(c,k))||direct(c[k]);
  function sound(c,k,short=false){
    const name={pair:'Both languages',pur:'Purhépecha',spa:'Spanish'}[k];
    const active=canPlay(c,k);
    const url=c[k];
    if(!active&&!/^https:\/\//i.test(url))return null;
    const title=active?'Play '+name:'Open '+name+' in Drive';
    const kids=[ico('audio',short?24:19),!short&&(active?name:name+' · Drive')];
    const attributes={className:short?'soundicon':'btn quiet',title,'aria-label':title};
    return active?h('button',{...attributes,'data-action':'play:'+c.id+':'+k,type:'button'},...kids):
      h('a',{...attributes,href:url,rel:'noopener noreferrer',target:'_blank'},...kids);
  }
  function reading(c){
    return div('reading',div('',label('Pronunciation'),c.ipa&&text(c.ipa),
      sub('Listen to the recording, then repeat the word aloud.'),
      div('actions',...['pur','spa','pair'].map(k=>sound(c,k))),
      !canPlay(c,'pair')&&!canPlay(c,'pur')&&sub('Drive recordings open in a new tab. Attach a local copy for playback here.')),
      div('',label('Word type'),text(c.pos||'Unspecified'),label('Local recordings'),
        div('actions',file(c.id+':pair','audio/*','Combined'),file(c.id+':pur','audio/*','Purhépecha'),file(c.id+':spa','audio/*','Spanish'))));
  }
  function meaning(c){
    const evidence=(lang,t)=>numbers(c,c.evidence?.[lang+':'+t]||[]);
    const alternatives=(lang,list)=>list.length?list.map((t,i)=>h('span',{key:i},i?', ':'',t,evidence(lang,t))):'None listed';
    const refs=[c.mn,p.mn!=='Spanish'&&c.mnEN,p.mn!=='English'&&c.mnES].filter(Boolean);
    return div('meaning',div('alternatives',label('Other meanings'),sub(alternatives('Spanish',c.altES)),
      label('Other spellings'),sub(alternatives('Purhépecha',c.altP)),label('Word type'),sub(c.pos||'Unspecified')),
      div('',label('Mnemonic'),refs.length?refs.map((t,i)=>h('p',{key:i},t)):sub('No reference mnemonic yet.'),
        h('label',{htmlFor:'note',className:'note-title'},'My mnemonic'),
        h('textarea',{id:'note','data-note':c.id,rows:3,defaultValue:s.notes[c.id]||'',placeholder:'What helps you remember this word?'}),
        div('meta note-status',s.notes[c.id]?'Saved on this device':'Saves automatically on this device')));
  }
  function composition(c){
    if(!c.parts)return div('no-data',label('Composition'),sub('No breakdown is listed for this word.'));
    const pieces=c.parts.split('-');
    return div('no-data',div('parts',...pieces.map((piece,i)=>div('',h('strong',null,piece),span('meta',c.documented&&c.pos==='Verb'&&pieces.length===2&&pieces[1]==='ni'?(i===0?'Stem':'Infinitive'):'Part '+(i+1))))),
      sub(c.documented?'Documented breakdown':'Provisional breakdown · awaiting confirmation'));
  }
  const context=c=>div('context',c.exP&&text(c.exP),c.exES&&sub(c.exES));
  const tabs=['Composition','Reading','Meaning','Context'];
  function footnotes(c){
    const ids=[...new Set([c.base,...Object.values(c.evidence||{}).flat()].filter(Boolean))];
    return ids.map(id=>{
      const code=id.split('-')[0],src=v.profiles[code];
      return {id,label:src?[src.name,src.work,src.year].filter(Boolean).join(' · '):code};
    });
  }
  function numbers(c,ids){
    const items=footnotes(c);
    return ids.map(id=>{
      const i=items.findIndex(item=>item.id===id);
      return i>=0?h('a',{className:'footref',key:id,href:'#source-'+id,title:items[i].label,'aria-label':'Source '+(i+1)},'['+(i+1)+']'):null;
    });
  }
  function sources(c){
    const items=footnotes(c);
    return items.length?div('bibliography',label('Sources'),
      h('ol',null,...items.map(({id,label:work})=>h('li',{id:'source-'+id,key:id},work,' · ',h('code',null,id)))),
      p.english&&c.en&&sub('English · '+(c.confirmed?'Confirmed':'Provisional')+' · '+(c.enBasis||'Project translation'))):null;
  }
  function wordInfo(c,all=true){
    const k=canPlay(c,'pur')?'pur':canPlay(c,'pair')?'pair':c.pur?.startsWith('https:')?'pur':'pair';
    return div('wordinfo',div('wordhero',span('eyebrow',[c.topic,c.theme,c.pos].filter(Boolean).join(' / ')),
      div('wordtitle',h('h1',{lang:'pua'},c.p),sound(c,k,true)),
      div('gloss',h('em',{lang:'es'},c.es),numbers(c,[c.base]),p.english&&c.en&&span('glossen',' · '+c.en+(!c.confirmed?' (provisional)':''))),
      c.cue&&span('cue',c.cue)),
      all?div('sheet',div('tabs single',span('tab chosen','Information')),
        div('sheetbody allinfo',head('Meaning'),meaning(c),head('Reading'),reading(c),head('Context'),context(c),head('Composition'),composition(c))):
        div('sheet',div('tabs',...tabs.map((t,i)=>b('tab:'+i,'tab '+(v.tab===i?'chosen':''),t))),
        div('sheetbody',[composition,reading,meaning,context][v.tab](c))),
      sources(c),div('metadata',c.id+' · 003 Chamoreau',span('meta',stageLabel(c)+(c.reverse?'':' · Meaning only'))));
  }
  function lessonView(){
    const study=page==='lesson',ids=study?lesson.ids:v.list,i=study?lesson.i:v.pos,c=index[ids[i]];
    const prevOK=i>0,nextOK=i<ids.length-1;
    return div('reader',div('flex between',
        back(study?'go:home':'return',study?'Dashboard':v.returnPage==='home'?'Dashboard':'Vocabulary'),
        span('counter',(study?'Lesson':'Word')+' · '+(i+1)+' of '+ids.length),
        study?primary('startQuiz','Start quiz'):ib('return','close','Close')),
      div('flank',prevOK?ib('prev','prev','Previous word','sidebtn left',24):null,
        wordInfo(c,!study),nextOK?ib('next','next','Next word','sidebtn right',24):null),
      div('flex between readerfoot',prevOK?secondary('prev','Previous'):span('',''),nextOK?primary('next','Next word'):study?primary('startQuiz','Start quiz'):secondary('return','Done')));
  }
  function audioSetup(){
    const playable=listeningPool(cards,clips),hard=listeningPool(cards,clips,true);
    const sample=index.P00001||cards[0],stem=fileStem(sample);
    return div('standard narrow',back('go:home','Dashboard'),div('pagehead',title('Listening'),ico('listen',32)),
      panel(head('Listening practice'),sub('Answer in Purhépecha, then check the information card. Listening never changes your review schedule.'),
        toggle('listen','Enable listening practice','Practice at your own pace.'),
        div('setting',div('',label('Transcription'),sub('Repeat what you hear in Purhépecha. '+playable.length+' ready.')),
        p.listen&&playable.length>0&&primary('free',v.free&&!v.free.hard?'Resume':'Start')),
        div('setting',div('',label('Hard mode'),sub('Hear Spanish and type the Purhépecha word. '+hard.length+' ready.')),
        p.listen&&hard.length>0&&primary('hard',v.free?.hard?'Resume':'Start hard mode')),
        !hard.length&&sub('Hard mode needs a Spanish-only clip and a clear prompt. Combined tracks are excluded.'),
        !playable.length&&sub('Add recordings below or attach one in a word’s Reading section.')),
      panel(head('Shared audio'),sub('Use the public address of your Karani audio library for this browser. Local files take priority.'),
        h('form',{id:'audioUrlForm',className:'adminsearch'},
          h('input',{id:'audioUrl',type:'url',required:true,defaultValue:v.audioURL||v.remote?.audio||'',placeholder:'https://karani-audio.…workers.dev','aria-label':'Public audio address'}),
          h('button',{type:'submit',className:'btn primary'},'Connect audio'),v.audioURL&&secondary('audioClear','Reset')),
        v.trackStatus&&sub(v.trackStatus)),
      panel(head('Add recordings'),sub('Choose one or more files. They stay in this browser. Use your Word ID or the original recording ID at the start of each filename.'),
        div('actions',file('audio','audio/*','Choose recordings',true),secondary('labels','Practice word labels')),
        label('Example for '+sample.p),div('examples',...['both','pur','es'].map((t,i)=>div('flex between',span('', ['Combined','Purhépecha','Spanish'][i]),h('code',null,stem+'_'+t+'.mp3')))),
        sub('Keep the original extension, such as .wav or .m4a. For an unlabeled file, find the word in Vocabulary and attach the file under Reading.'),
        link('go:words','Find a word')),
      !v.remote&&panel(head('Workbook columns'),sub('Shared audio matches by Word ID without new columns. For local imports, keep Audio in AA and optionally add Audio Purhépecha and Audio Spanish at the end of Vocabulary (AU and AV in the original workbook).')));
  }
  function quiz(){
    const q=v.summary||(v.freeActive?v.free:s.quiz),free=q.mode==='listen',lessonQuiz=q.mode==='lesson';
    const name=free?(q.hard?'Hard mode':'Listening'):lessonQuiz?'Lesson quiz':'Reviews';
    if(!q.queue.length){
      const first=q.ids.map(id=>s.progress[id]?.due).filter(Boolean).sort((a,b)=>a-b)[0];
      return div('standard narrow',panel(div('empty',img(free?'logo':'stage1','stagepic'),title(name+' complete'),
        text(q.ids.length+' words · '+q.history.filter(x=>!x.miss).length+' correct answers in '+q.history.length+' attempts'),
        sub(free?'Your review schedule is unchanged.':first?'Next review in this set · '+time(first,now):'All words in this set reached '+describe(s,4)+'.'),
        primary('finish','Back to dashboard'))));
    }
    const [id,lang]=q.queue[0],c=index[id],wrong=q.feedback==='wrong',spanish=lang==='es';
    const expected=spanish?c.es+(p.english&&c.en?' · '+c.en:''):c.p;
    return div('reader quiz',div('flex between',back(free?'go:listen':'go:home',free?'Listening':'Dashboard'),span('counter',name),span('meta',q.done.length+' / '+q.ids.length+' words')),
      bar(q.done.length,q.ids.length),
      div('question',span('eyebrow',free?(q.hard?'Listen in Spanish · Answer in Purhépecha':'Listen and transcribe'):spanish?(c.en?'Meaning · Answer in Spanish or English':'Meaning · Answer in Spanish'):'Spelling · Answer in Purhépecha'),
        free?div('',q.hard&&h('h1',{lang:'es'},c.es),div('centerbuttons',b('play:'+id+':'+(q.hard?'spa':canPlay(c,'pur')?'pur':'pair'),'btn primary large',ico('audio',25),q.hard?'Play Spanish':'Play recording'))):
          h('h1',{lang:spanish?'pua':'es'},spanish?c.p:c.es),
        (!free||q.hard)&&c.cue&&span('cue',c.cue)),
      !q.feedback?div('answer',
        h('form',{id:'answerform'},h('input',{id:'answer',type:'text',autoCapitalize:'off',autoCorrect:'off',autoComplete:'off',spellCheck:false,'aria-label':spanish?'Meaning answer':'Purhépecha answer',placeholder:spanish?(c.en?'Spanish or English':'Type in Spanish'):'Type in Purhépecha',defaultValue:q.attempt}),h('button',{type:'submit',className:'btn primary'},'Check')),
        q.notice&&div('notice',q.notice),
        div('chars',...[...(spanish?'áéíóúüñ':"áéíóúïîñ'")].map(ch=>b('char:'+ch,'char',ch)))):
        div('',div('feedback '+(wrong?'incorrect':'correct'),div('',label(wrong?'Incorrect':'Correct'),
          text(wrong?'You entered “'+q.attempt+'”. Expected “'+expected+'”.':q.attempt)),
          div('actions',wrong&&secondary('typo','Typo'),primary('advance',q.queue.length===1&&(!wrong||free)?'Finish':'Continue'))),
          (free||wrong||v.expanded)?wordInfo(c):div('centerbuttons',link('info','Show information'))));
  }
  const render={admin:()=>editor(h,v),home:dashboard,topics:topicPage,words:vocabulary,settings,schedule,progress,lesson:lessonView,detail:lessonView,listen:audioSetup,quiz};
  return div('app'+(p.dark?' dark':''),header,h('main',{className:'wrap'},
    v.message&&div('notice flex between',span('',v.message),ib('dismiss','close','Dismiss','tiny',18)),render[page]()),
    h('div',{role:'status',id:'status',className:'toast','aria-live':'polite'}));
}

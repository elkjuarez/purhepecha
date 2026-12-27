// Dry run by default. This only copies identifiable files and never overwrites.
import {readFile,readdir,mkdir,copyFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,parse,resolve,basename} from 'node:path';
const [src,dest,kind='both',flag]=process.argv.slice(2);
if(!src||!dest||!['both','pur','es'].includes(kind)||(flag&&flag!=='--copy')){
  throw Error('Usage: node scripts/label-audio.mjs INPUT_FOLDER OUTPUT_FOLDER both|pur|es [--copy]');
}
if(resolve(src)===resolve(dest))throw Error('Choose a separate output folder.');
const rows=(await readFile('data/Purhepecha_audio.tsv','utf8')).trimEnd().split('\n').slice(1).map(s=>s.split('\t'));
const files=(await readdir(src,{withFileTypes:true})).filter(d=>d.isFile()&&/\.(wav|m4a|mp3|ogg|flac|aac|opus|webm)$/i.test(d.name));
const used=new Set();let planned=0,linked=0;
if(flag)await mkdir(dest,{recursive:true});
for(const entry of files){
  const {name,ext}=parse(entry.name);
  const rowsForID=rows.filter(row=>[row[0],row[3],row[4],...(row[11]||'').split(' | ')].some(id=>id&&name.toLowerCase()===id.toLowerCase())||
    (row[13]&&name===row[13])||[row[6],row[7],row[8]].some(f=>f&&!f.includes('/')&&name===parse(f).name));
  if(!rowsForID.length){console.log('Unmatched',entry.name);continue}
  linked++;
  for(const row of rowsForID){
    const target=parse(basename(row[6])).name.replace(/_both$/,'_'+kind)+ext;
    if(used.has(target)){console.log('Duplicate source skipped',entry.name,target);continue}
    used.add(target);
    if(flag){
      try{await copyFile(join(src,entry.name),join(dest,target),constants.COPYFILE_EXCL)}
      catch(e){if(e.code!=='EEXIST')throw e;console.log('Exists, skipped',target);continue}
    }
    planned++;console.log(entry.name,'=>',target);
  }
}
console.log(linked,'of',files.length,'recordings identified.',planned,flag?'copies made.':'copies planned. Add --copy to run.');

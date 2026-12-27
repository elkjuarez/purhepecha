import {readdir,mkdir,stat,copyFile,writeFile,mkdtemp,rm,open} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const tracks={pur:'pur',es:'spa',both:'pair'};
export async function inventory(dir){
  const files=[],ignored=[],index={};
  for(const e of await readdir(dir,{withFileTypes:true})){
    if(!e.isFile()||e.name.startsWith('.'))continue;
    const match=e.name.match(/^(P\d{5,})_.+_(pur|es|both)\.mp3$/iu);
    if(!match){ignored.push(e.name);continue}
    const id=match[1].toUpperCase(),suffix=match[2].toLowerCase(),key=tracks[suffix];
    const out=id+'_'+suffix+'.mp3';
    index[id]??={};
    if(index[id][key])throw Error('Duplicate track for '+out+'. Keep only one version.');
    const src=join(dir,e.name),size=(await stat(src)).size;
    if(size<4||size>25*1024*1024)throw Error('Check the file size of '+e.name);
    const f=await open(src,'r');
    const buf=Buffer.alloc(4);
    try{await f.read(buf,0,4,0)}finally{await f.close()}
    if(buf.toString('ascii',0,3)!=='ID3'&&!(buf[0]===255&&(buf[1]&224)===224))throw Error('Expected MP3 data in '+e.name);
    index[id][key]='/audio/'+out;
    files.push({src,out,size});
  }
  if(!files.length)throw Error('No matching files. Select the folder containing P00001_ch-anani_pur.mp3 and the other MP3s.');
  if(files.length>19995)throw Error('Too many files for this static deployment.');
  return {files,ignored,index};
}
export async function stage(plan,dir){
  await mkdir(join(dir,'audio'),{recursive:true});
  for(const {src,out} of plan.files)await copyFile(src,join(dir,'audio',out));
  await writeFile(join(dir,'tracks.json'),JSON.stringify(plan.index));
  await writeFile(join(dir,'_headers'),'/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n  Cache-Control: public, max-age=300\n');
  await writeFile(join(dir,'index.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Karani audio</title><body style="font:18px system-ui;max-width:40em;margin:12vh auto;padding:24px"><h1>Karani audio</h1><p>'+plan.files.length+' tracks · '+Object.keys(plan.index).length+' words</p><p>Use this site address in Karani’s Listening settings.</p><audio controls preload="none" src="/audio/'+plan.files[0].out+'"></audio></body></html>');
}
async function main(){
  const [dir,action='--check']=process.argv.slice(2);
  if(!dir||!['--check','--publish'].includes(action))throw Error('Usage: node scripts/audio.mjs "/path/to/audio" [--publish]');
  const plan=await inventory(resolve(dir));
  console.log(plan.files.length+' MP3s, '+Object.keys(plan.index).length+' Word IDs. '+plan.ignored.length+' other files ignored.');
  if(plan.ignored.length)console.log('First unmatched names:',plan.ignored.slice(0,10));
  for(const [suffix,kind] of Object.entries(tracks))console.log(suffix,Object.values(plan.index).filter(t=>t[kind]).length);
  if(action==='--check'){console.log('Local check only. Use --publish with the complete folder to share the tracks.');return}
  console.log('Publishing the complete set of matching MP3s publicly under karani-audio. Originals stay in place.');
  const temp=await mkdtemp(join(tmpdir(),'karani-audio-'));
  try{
    await stage(plan,join(temp,'assets'));
    await writeFile(join(temp,'wrangler.json'),JSON.stringify({name:'karani-audio',compatibility_date:'2025-09-01',workers_dev:true,preview_urls:false,assets:{directory:'./assets'}}));
    const res=spawnSync(process.platform==='win32'?'npx.cmd':'npx',['--yes','wrangler@4','deploy','--config',join(temp,'wrangler.json')],{cwd:temp,stdio:'inherit',shell:process.platform==='win32'});
    if(res.status!==0)throw Error('Upload failed. Check your Cloudflare login and try again with the entire folder.');
    console.log('Copy the https://karani-audio.…workers.dev address above into Listening → Shared audio.');
  }finally{await rm(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1});

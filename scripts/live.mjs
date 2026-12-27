// Build a clean live folder. Only app files enter the public assets directory.
import {readFile,writeFile,readdir,rm,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {mapping} from '../lib/workbook.mjs';
import {mapFile} from '../lib/server.mjs';
if(!import.meta.url.endsWith('/scripts/live.mjs')||!(await readFile('package.json','utf8')).includes('"karani"'))throw Error('Run this from the Karani folder.');
const dir=resolve('cloud/.build');
const map=process.argv[2]?mapping(await readFile(process.argv[2],'utf8')):await mapFile();
if(Object.keys(map).some(k=>!/^P\d+$/.test(k)))throw Error('Check the Word ID header and rows in the course map.');
const order=Object.fromEntries(Object.entries(map).map(([id,{topic,area,theme,role,order,core,earlier,check}])=>[id,{topic,area,theme,role,order,core,earlier,check:check?'Check':''}]));
await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});
await writeFile(dir+'/order.json',JSON.stringify(order));
execFileSync(process.execPath,['scripts/offline.mjs','--live'],{stdio:'inherit'});
for(const path of await readdir(dir+'/assets',{recursive:true,withFileTypes:true})){
  if(path.isDirectory())continue;
  if(!path.isFile()||!/^([\w-]+\.js|index\.html|study\.css|[\w-]+\.svg|[\w-]+\.ttf|[\w-]+-OFL\.txt)$/.test(path.name))throw Error('Unexpected public file. Check public/ before deployment.');
}
console.log('Built Karani for Cloudflare. '+Object.keys(order).length+' curriculum entries. Course data comes from Google Sheets.');

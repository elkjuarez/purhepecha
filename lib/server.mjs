import {readFile,readdir,stat} from 'node:fs/promises';
import {readWorkbook,course,mapping} from './workbook.mjs';
import {resolve} from 'node:path';
export async function latest(dir){
  const paths=(await readdir(dir)).filter(n=>n.endsWith('.xlsx')&&!n.startsWith('~$')).map(n=>resolve(dir,n));
  const files=await Promise.all(paths.map(async path=>({path,time:(await stat(path)).mtimeMs})));
  return files.sort((a,b)=>b.time-a.time)[0]?.path;
}
export async function mapFile(){
  try{return mapping(await readFile('data/course-map.tsv','utf8'))}
  catch(e){if(e.code!=='ENOENT')throw e;return {}}
}
export async function bundled(){
  try{return await readFile('data/course.json','utf8')}
  catch(e){if(e.code!=='ENOENT')throw e;return readFile('data/demo.json','utf8')}
}
export async function loadCourse(path){
  const map=await mapFile();
  return {map,...course(await readWorkbook(await readFile(path)),map)};
}

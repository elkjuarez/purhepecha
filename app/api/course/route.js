import {latest,loadCourse,bundled} from '../../../lib/server.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(){
  try{
    const workbook=await latest('data');
    const body=workbook?JSON.stringify(await loadCourse(workbook)):await bundled();
    return new Response(body,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store'}});
  }catch(error){
    console.error('Course import failed:',error.message);
    return Response.json({error:'Course import failed.'},{status:422});
  }
}

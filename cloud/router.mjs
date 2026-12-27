import {Problem,list,save,feed} from './sheets.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const errorInfo=e=>e instanceof Problem?{error:e.message,status:e.status}:{error:'Could not contact the course service. Check Worker configuration.',status:503};
export function editStatus(env,master){
  const configured=!!(env.EDITOR_SHEET_ID&&env.EDITOR_JSON&&master);
  const test=env.EDITOR_SHEET_ID!==master;
  return {configured,test,editing:configured&&env.EDIT_ENABLED===(test?'test':'live')};
}
export async function editorAction(env,master,action,body,db){
  try{
    const status=editStatus(env,master);
    if(!status.configured)throw new Problem(503,'Set the private editor credentials and spreadsheet ID first.');
    if(action==='list')return await list(db(),body);
    if(action!=='save'||!status.editing)throw new Problem(403,'Editing is disabled for this spreadsheet.');
    return await save(db(),body);
  }catch(e){return errorInfo(e)}
}
export async function route(request,env,services){
  try{
    const {user,owner}=await services.identity(request,env);
    if(!user)throw new Problem(401,'Sign-in required.');
    const url=new URL(request.url);
    const path=url.pathname,method=request.method;
    if(path==='/api/session'&&method==='GET'){
      let access={editing:false,configured:false};
      if(owner&&env.EDITOR)try{access=await env.EDITOR.status(env.SHEET_ID)}catch{}
      return json({user,owner,...access,audio:env.AUDIO_ORIGIN||'',map:services.map||{}});
    }
    const match=path.match(/^\/api\/feed\/(vocabulary|answers|profiles)\/(\d{1,3})$/);
    if(match&&method==='GET'){
      const run=()=>feed(services.reader(env),match[1],Number(match[2]));
      const result=services.cached?await services.cached(url,owner&&url.searchParams.get('fresh')==='1',run):await run();
      return json(result);
    }
    if(path==='/api/admin/list'||path==='/api/admin/save'){
      if(!owner||method!=='POST'||request.headers.get('Origin')!==url.origin||request.headers.get('X-Karani')!=='admin'||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')
        throw new Problem(403,'Owner access required.');
      if(!env.EDITOR)throw new Problem(503,'The editor is unavailable.');
      const raw=await request.text();
      if(raw.length>24000)throw new Problem(400,'Request too large.');
      let body;try{body=JSON.parse(raw)}catch{throw new Problem(400,'Invalid request.')}
      if(!body||typeof body!=='object'||typeof body.kind!=='string')throw new Problem(400,'Invalid request.');
      const result=await env.EDITOR.run(env.SHEET_ID,path.split('/').pop(),body);
      return result.error?json({error:result.error},result.status):json(result);
    }
    return json({error:'Unknown request.'},404);
  }catch(e){const {error,status}=errorInfo(e);return json({error},status)}
}

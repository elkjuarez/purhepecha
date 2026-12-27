import {WorkerEntrypoint} from 'cloudflare:workers';
import {googleToken} from './auth.mjs';
import {googleSheets} from './sheets.mjs';
import {editStatus,editorAction} from './router.mjs';

// Only the named service binding invokes these methods. No HTTP endpoint is exposed.
export default class KaraniEditor extends WorkerEntrypoint {
  fetch(){return new Response('Not found',{status:404})}
  status(master){return editStatus(this.env,master)}
  async run(master,action,body){
    return editorAction(this.env,master,action,body,()=>googleSheets(this.env.EDITOR_SHEET_ID,()=>googleToken(this.env.EDITOR_JSON,true)));
  }
}

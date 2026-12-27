import {identity,googleToken} from './auth.mjs';
import {googleSheets} from './sheets.mjs';
import {route} from './router.mjs';
import map from './.build/order.json';

export default {
  async fetch(request,env,ctx){
    if(!new URL(request.url).pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
    return route(request,env,{
      identity,map,
      reader:()=>googleSheets(env.SHEET_ID,()=>googleToken(env.READER_JSON)),
      // Cache only filtered feed data. Every lookup follows Access verification.
      async cached(url,force,run){
        const cache=caches.default;
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(env.SHEET_ID));
        const version=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
        const key=new Request(url.origin+'/api/cache/v1/'+version+url.pathname);
        if(!force){
          const hit=await cache.match(key).catch(()=>null);
          if(hit)return hit.json();
        }
        const data=await run();
        ctx.waitUntil(cache.put(key,Response.json(data,{headers:{'Cache-Control':'max-age=60'}})).catch(()=>{}));
        return data;
      }
    });
  }
};

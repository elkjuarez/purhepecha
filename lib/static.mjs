// Tiny DOM adapter for the dependency-free preview. The Next app passes
// React.createElement to the exact same view components.
import {cloudCourse} from './remote.mjs';
import {mount} from './controller.mjs';
import {view} from './view.mjs';
export function dom(tag,props,...children){
  const svg=tag==='svg'||tag==='path';
  const el=svg?document.createElementNS('http://www.w3.org/2000/svg',tag):document.createElement(tag);
  for(const c of children.flat(Infinity)){
    if(c!==false&&c!=null)el.append(c);
  }
  for(const [k,val] of Object.entries(props||{})){
    if(k==='key'||val==null||(k==='disabled'&&!val))continue;
    if(k==='style')Object.assign(el.style,val);
    else if(k==='defaultValue')el.value=val;
    else if(k==='defaultChecked')el.checked=val;
    else if(k==='htmlFor')el.htmlFor=val;
    else if(k==='className')el.className=val;
    else if(k==='multiple')el.multiple=val;
    else el.setAttribute(svg?k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()):k,val);
  }
  return el;
}
const root=document.getElementById('study');
const data=document.querySelector('meta[name="karani-live"]')?cloudCourse():fetch('/course.json').then(r=>{if(!r.ok)throw Error();return r.json()});
data.then(data=>mount(root,data,v=>root.replaceChildren(view(dom,v)))).catch(err=>{root.textContent=err.message||'Course unavailable. Reload to try again.'});

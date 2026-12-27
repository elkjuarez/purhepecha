'use client';
import {createElement,useRef,useEffect,useState} from 'react';
import {mount} from '../lib/controller.mjs';
import {view} from '../lib/view.mjs';

export default function Study(){
  const root=useRef(null);
  const [content,setContent]=useState('Loading your course…');
  useEffect(()=>{
    const controller=new AbortController();
    let unmount,rev=0;
    fetch('/api/course',{signal:controller.signal,cache:'no-store'}).then(async response=>{
      if(!response.ok)throw Error('Course import failed. Check the latest workbook in data/.');
      const data=await response.json();
      if(!controller.signal.aborted)unmount=mount(root.current,data,model=>{
        setContent(createElement('div',{key:++rev},view(createElement,model)));
      });
    }).catch(error=>{if(!controller.signal.aborted)setContent(error.message)});
    return ()=>{controller.abort();unmount?.()};
  },[]);
  return createElement('div',{id:'study',ref:root},content);
}

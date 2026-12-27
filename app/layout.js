import './study.css';
import React from 'react';
export const metadata={title:'Karani · Study dashboard',description:'Learn Spanish and Purhépecha vocabulary with spaced practice.',icons:{icon:'/art/logo.svg'},robots:{index:false,follow:false}};
export default function Layout({children}){
  return React.createElement('html',{lang:'en'},React.createElement('body',null,children));
}

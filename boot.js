import {operations,isLevel} from './operations.js';
﻿const q=new URLSearchParams(location.search);
const playing=isLevel(q.get('level'))||q.has('join');
if(playing){
 document.querySelector('#lobby').remove();
 document.body.classList.add('playing');
 await import('./main.js');
}else{
 for(const [id,op] of Object.entries(operations)){
  const a=document.createElement('a');a.href='/?level='+id;
  const name=document.createElement('strong'),brief=document.createElement('span');name.textContent=op.title;brief.textContent=op.brief;
  a.append(name,brief);document.querySelector('.choices').append(a);
 }
 document.title='赤岩战区 · 选择战场';
 document.querySelector('#deploy').focus();
}

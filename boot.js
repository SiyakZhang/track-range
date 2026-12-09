import {isLevel} from './operations.js';
﻿const q=new URLSearchParams(location.search);
const playing=(q.get('level')==='assault'||isLevel(q.get('level')))||q.has('join');
if(playing){
 document.querySelector('#lobby').remove();
 document.body.classList.add('playing');
 await import('./main.js');
}else{
 document.title='赤岩战区 · 选择战场';
 document.querySelector('#deploy').focus();
}

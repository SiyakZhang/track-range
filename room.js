import {operations} from './operations.js';
﻿const query=new URLSearchParams(location.search);
export const level=query.get('level');
export const assault=level==='assault';
if(assault&&!/^\d{1,10}$/.test(query.get('seed')??'')){
 query.set('seed',String(crypto.getRandomValues(new Uint32Array(1))[0]));
 history.replaceState(null,'','?'+query);
}
export const runSeed=Number(query.get('seed'))>>>0;
export const operation=Object.hasOwn(operations,level)?operations[level]:null;
export const defense=assault||level==='defense'||!!operation;
export const visiting=query.has('join');
export function roomLink(onJoin,onLeave,onInput,onState){
 const panel=document.getElementById('roomState'),button=document.getElementById('hostRoom');
 let socket,paired=false;
 const send=msg=>{if(socket?.readyState===1)socket.send(JSON.stringify(msg))};
 function connect(){
  if(socket)return;
  button.hidden=true;
  const url=new URL('/crew',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
  if(visiting)url.searchParams.set('join',query.get('join'));
  socket=new WebSocket(url);panel.textContent='连接房间中…';
  socket.onmessage=({data})=>{
   const m=JSON.parse(data);
   if(m.type==='room'){
    const link=new URL(location.href);link.searchParams.set('join',m.id);
    if(['127.0.0.1','localhost'].includes(link.hostname)&&m.lan)link.hostname=m.lan;
    const field=document.getElementById('invite');field.hidden=false;field.value=link.href;
    field.onclick=()=>field.select();panel.textContent='把邀请地址发给局域网队友';
   }
   if(m.type==='joined'){paired=true;onJoin();panel.textContent='双人合作 · 你是 1 号车'}
   if(m.type==='left'){paired=false;onLeave();panel.textContent='队友已离开 · 可继续单人作战'}
   if(m.type==='input'&&paired)onInput(m);
   if(m.type==='state'&&visiting){paired=true;panel.textContent='双人合作 · 你是 2 号车';onState(m)}
  };
  socket.onclose=()=>{paired=false;socket=null;panel.textContent=visiting?'房间已结束或已满 · 返回单人关卡':'房间已关闭';if(!visiting){onLeave();button.hidden=false}document.getElementById('invite').hidden=true};
 }
 button.onclick=connect;if(visiting)connect();
 return {get paired(){return paired},send};
}

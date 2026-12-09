import { WebSocketServer,WebSocket } from 'ws';
import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';
function relay(server){
 const rooms=new Map(),wss=new WebSocketServer({noServer:true,maxPayload:128*1024});
 const send=(s,msg)=>{if(s?.readyState===WebSocket.OPEN)s.send(JSON.stringify(msg))};
 server.httpServer.on('upgrade',(req,socket,head)=>{
  const url=new URL(req.url,'http://localhost');if(url.pathname!=='/crew')return;
  if(req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)){socket.destroy();return}
  wss.handleUpgrade(req,socket,head,s=>{
   const code=url.searchParams.get('join'),host=!code;
   const id=code||randomBytes(5).toString('hex'),room=host?{host:s}:rooms.get(id);
   if(!room||room.guest){s.close(1008,'unavailable');return}
   if(host){
    rooms.set(id,room);
    const lan=Object.values(networkInterfaces()).flat().find(i=>i?.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address));
    send(s,{type:'room',id,lan:lan?.address});
   }else{room.guest=s;send(room.host,{type:'joined'})}
   s.on('error',()=>s.close());
   s.on('message',raw=>{
    try{
     const m=JSON.parse(raw);
     if(host && m.type==='state')send(room.guest,m);
     if(!host && m.type==='input')send(room.host,m);
    }catch{s.close(1007,'invalid message')}
   });
   s.on('close',()=>{
    if(host){rooms.delete(id);room.guest?.close(1001,'host left')}
    else if(room.guest===s){room.guest=null;send(room.host,{type:'left'})}
   });
  });
 });
 server.httpServer.on('close',()=>wss.close());
}
export default {server:{host:'0.0.0.0'},plugins:[{name:'crew-relay',configureServer:relay,configurePreviewServer:relay}]};

export function makeRadar(canvas,bounds,obstacles,height){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const scale=Math.min((w-12)/(bounds.half*2),(h-12)/(bounds.south-bounds.north));
 const px=x=>w/2+x*scale,pz=z=>6+(z-bounds.north)*scale;
 let relief;
 if(height){
  relief=document.createElement('canvas');relief.width=w;relief.height=h;
  const layer=relief.getContext('2d');
  for(let x=-bounds.half;x<bounds.half;x+=4)for(let z=bounds.north;z<bounds.south;z+=4){
   const elevation=height(z+2,x+2);if(elevation<.2)continue;
   layer.fillStyle='rgba(179,155,98,'+(.09+elevation*.075)+')';
   layer.fillRect(px(x),pz(z),4*scale+.4,4*scale+.4);
  }
 }
 return function draw({grass,walls,friends,foes,local,base,objectives=[],reports=[],infantry=[],large=false}){
  ctx.clearRect(0,0,w,h);if(relief)ctx.drawImage(relief,0,0);
  ctx.strokeStyle='#89b7ad32';ctx.lineWidth=1;
  for(let x=-bounds.half;x<bounds.half;x+=12){ctx.beginPath();ctx.moveTo(px(x),6);ctx.lineTo(px(x),h-6);ctx.stroke()}
  for(let z=bounds.north;z<bounds.south;z+=12){ctx.beginPath();ctx.moveTo(5,pz(z));ctx.lineTo(w-5,pz(z));ctx.stroke()}
  ctx.fillStyle='#597849';for(const [x,z] of grass)ctx.fillRect(px(x-4),pz(z-4),8*scale,8*scale);
  ctx.fillStyle='#687a78';for(const b of obstacles)ctx.fillRect(px(b.x-b.w/2),pz(b.z-b.d/2),b.w*scale,b.d*scale);
  ctx.fillStyle='#c19369';for(const wall of walls)if(wall.group.visible&&wall.group.parent)ctx.fillRect(px(wall.group.position.x-wall.w/2),pz(wall.group.position.z-wall.d/2),wall.w*scale,wall.d*scale);
  function mark(m,color,r){
   if(!m?.root.visible||!m.root.parent)return;
   const p=m.root.position,q=m.root.quaternion;
   const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
   ctx.save();ctx.translate(px(p.x),pz(p.z));ctx.rotate(-yaw);ctx.fillStyle=color;ctx.beginPath();
   ctx.moveTo(0,-r);ctx.lineTo(r*.8,r*.8);ctx.lineTo(-r*.8,r*.8);ctx.closePath();ctx.fill();ctx.restore();
  }
  if(large){
   ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
   for(const [x,z] of reports){
    ctx.beginPath();ctx.arc(px(x),pz(z),scale*8,0,Math.PI*2);ctx.fillStyle='#df735a40';ctx.fill();
    ctx.strokeStyle='#ef8b65';ctx.stroke();ctx.fillStyle='#ffd19c';ctx.fillText('?',px(x),pz(z));
   }
   for(const p of infantry){ctx.fillStyle=p.friendly?'#9de1a6':'#ff936e';ctx.fillRect(px(p.x)-2,pz(p.z)-2,4,4)}
  }
  for(const g of objectives){
   const x=px(g.x),z=pz(g.z);ctx.strokeStyle='#ffcf61';ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(x,z,large?8:4,0,Math.PI*2);ctx.stroke();
   if(large){ctx.fillStyle='#ffe6a3';ctx.fillText(g.label,x,z)}
  }
  if(base){
   const x=px(base.position.x),z=pz(base.position.z);
   ctx.strokeStyle='#ffe3aa';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-3,z+6);ctx.lineTo(x-3,z-7);ctx.stroke();
   ctx.fillStyle='#f3544b';ctx.fillRect(x-2,z-7,9,6);
  }
  friends.forEach(m=>mark(m,'#8fe0a1',large?7:4));foes.forEach(m=>mark(m,'#ff8269',large?8:4));
  mark(local,'#ffedba',large?9:6);
 };
}

export function makeRadar(canvas,bounds,obstacles){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const scale=Math.min((w-12)/(bounds.half*2),(h-12)/(bounds.south-bounds.north));
 const px=x=>w/2+x*scale,pz=z=>6+(z-bounds.north)*scale;
 return function draw({grass,walls,friends,foes,local,base}){
  ctx.clearRect(0,0,w,h);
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
  if(base){ctx.strokeStyle='#ffcf78';ctx.lineWidth=2;ctx.strokeRect(px(0)-5,pz(29)-5,10,10)}
  friends.forEach(m=>mark(m,'#8fe0a1',4));foes.forEach(m=>mark(m,'#ff8269',4));
  mark(local,'#ffedba',6);
 };
}

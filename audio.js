import {Vector3} from 'three';

// A single engine loop and short, spatialized bursts share one output bus.
export function battlefieldAudio(camera){
 let ctx,master,engine,level,noise,nextRifle=0;
 const offset=new Vector3(),right=new Vector3();
 async function enable(){
  if(!ctx){
   ctx=new AudioContext();master=ctx.createGain();master.gain.value=.38;master.connect(ctx.destination);
   engine=ctx.createOscillator();engine.type='triangle';level=ctx.createGain();level.gain.value=.04;
   engine.connect(level).connect(master);engine.start();
   noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
   const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  await ctx.resume();
 }
 function running(speed,active,enabled){
  if(!ctx)return;
  master.gain.setTargetAtTime(enabled&&!document.hidden ? .38 : 0,ctx.currentTime,.06);
  level.gain.setTargetAtTime(active ? .07 : 0,ctx.currentTime,.12);
  engine.frequency.setTargetAtTime(41+Math.min(13,Math.abs(speed))*3,ctx.currentTime,.18);
 }
 function burst(point,kind){
  if(ctx?.state!=='running'||document.hidden)return;
  offset.copy(point).sub(camera.position);
  const distance=offset.length(),now=ctx.currentTime+Math.min(.25,distance/320);
  const rifle=kind==='rifle';
  if(rifle){
   if(distance>110||ctx.currentTime<nextRifle)return;
   nextRifle=ctx.currentTime+.065;
  }
  right.set(1,0,0).applyQuaternion(camera.quaternion);
  const pan=ctx.createStereoPanner();pan.pan.value=offset.normalize().dot(right)*.9;
  const duration=rifle?.085:kind==='baseGun'?.10:kind==='parry'?.17:kind==='wreck'?.86:kind==='shot'?.40:.25;
  const filter=ctx.createBiquadFilter();filter.type='lowpass';
  filter.frequency.setValueAtTime((rifle?3600:kind==='parry'?5800:kind==='shot'?2400:1500)/(1+distance*.019),now);
  filter.frequency.exponentialRampToValueAtTime(100,now+duration);
  const envelope=ctx.createGain();
  envelope.gain.setValueAtTime(.001,now);
  envelope.gain.exponentialRampToValueAtTime((rifle?.24:kind==='baseGun'?.38:.84)/(1+distance*.044),now+.009);
  envelope.gain.exponentialRampToValueAtTime(.001,now+duration);
  const source=ctx.createBufferSource();source.buffer=noise;
  source.connect(filter).connect(envelope).connect(pan).connect(master);
  source.onended=()=>{source.disconnect();filter.disconnect();envelope.disconnect();pan.disconnect()};
  source.start(now);source.stop(now+duration);
 }
 return {enable,running,burst};
}

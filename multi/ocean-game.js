'use strict';
// The dive runs on the same fixed timestep, with the entire reaction world suspended.
let oceanGame=null;
const diveDuration=25;
const diveReturnStart=.62;
const whaleRadius=202;
const sharkDuration=3.38;
const diveInputs=new Map();
const diveButtons=new Map();
const diveClamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const diveLerp=(a,b,t)=>a+(b-a)*t;
const diveRandom=(lo,hi)=>diveLerp(lo,hi,Math.random());
const diveEase=(t,a,b)=>foodEase(t,a,b);

function releaseOceanKeys(){
  diveInputs.clear();
  for(const b of diveButtons.values())b.classList.remove('pressed');
}
function installOceanControls(){
  for(const [id,file] of Object.entries({shark:'1f988',tropical:'1f420',whale:'1f433',octopus:'1f419',warning:'26a0'})){
    loadArt('dive-'+id,file);
  }
  const canSteer=()=>oceanGame && !oceanGame.result && !pausePanel.open && !atlas.open;
  function input(source,key){
    if(key)diveInputs.set(source,key);
    else diveInputs.delete(source);
    const held=new Set(diveInputs.values());
    for(const [code,b] of diveButtons)b.classList.toggle('pressed',held.has(code));
  }
  for(const direction of ['Left','Up','Down','Right']){
    const key='Arrow'+direction;
    const button=document.querySelector('#dive-'+direction.toLowerCase());
    diveButtons.set(key,button);
    button.addEventListener('pointerdown',event=>{
      if(!canSteer() || event.button!==0)return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      input(event.pointerId,key);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      button.addEventListener(type,event=>input(event.pointerId,null));
    }
    button.addEventListener('contextmenu',event=>event.preventDefault());
  }
  document.addEventListener('keydown',event=>{
    if(!canSteer() || !diveButtons.has(event.key) || event.ctrlKey || event.metaKey || event.altKey)return;
    event.preventDefault();
    input(event.key,event.key);
  });
  document.addEventListener('keyup',event=>{
    if(diveInputs.has(event.key))input(event.key,null);
  });
  window.addEventListener('blur',releaseOceanKeys);
  document.addEventListener('visibilitychange',releaseOceanKeys);
}
function closeOceanGame(){
  if(!oceanGame)return;
  releaseOceanKeys();
  station.classList.remove('diving');
  oceanGame=null;
}
function beginOceanReturn(g){
  // Discard every piece of litter, including any still in the air or in transit.
  for(const p of pieces.values()){
    if(!oceanTrash.has(p.kind))continue;
    if(p.lift)p.lift.load=null;
    hydro.ice?.trapped.delete(p.body.id);
    world.remove(p);
  }
  const flight=antenna?.flight;
  if(flight){
    flight.cargo=flight.cargo.filter(p=>!oceanTrash.has(p.kind));
    if(flight.products)flight.products=flight.products.filter((p,i)=>i<flight.released || !oceanTrash.has(p.kind));
  }
  hydro.trashCount=0;
  hydro.floodUntil=0;
  hydro.divePlayed=false;
  hydro.impacts.length=0;
  const pool=reactions.water.mainPool;
  // Settle the paused splash particles once, before draining the extra water.
  reactions.water.droplets=reactions.water.droplets.filter(d=>d.pool!==pool);
  pool.add(pool.incoming);
  pool.incoming=0;
  const waterlineY=height-hydro.target/width;
  g.returning=[];
  for(const p of pieces.values()){
    const {body,radius:r}=p;
    const {x,y}=body.position;
    // Keep anchors and linked objects in their original arrangement.
    const linked=body.isStatic || p.orbit || p.lift || p.load || p.rod || p.bait || p.catch ||
      p.reaction || p.ascent || p.vortex || p.castFlight || p.kind==='🛸' || hydro.ice?.solid;
    const target=linked ? y : diveClamp(waterlineY*.39+y*.25,r+1,height-r);
    const from=-Math.max(1.6*r,body.bounds.max.y-body.bounds.min.y);
    const delay=Math.min(.31,g.returning.length*.075);
    g.returning.push({body,x,from,target,delay,linked});
    Body.setPosition(body,{x,y:from});
  }
}
function stepOceanReturn(g){
  const elapsed=Math.max(0,g.exit-diveReturnStart);
  const pool=reactions.water.mainPool;
  hydro.floodProgress=Math.max(0,1-elapsed/1.1);
  hydro.flood=diveEase(hydro.floodProgress,0,1);
  const volume=diveLerp(hydro.target,pool.capacity,hydro.flood);
  pool.take(0,Math.max(0,pool.volume-volume));
  if(hydro.ice)hydro.ice.level=pool.surface(0);
  // Hand the last part of each fall to Matter while the water is still receding.
  const duration=.76;
  for(const {body,x,from,target,delay,linked} of g.returning){
    const u=diveClamp((elapsed-delay)/(duration-delay),0,1);
    const y=diveLerp(from,target,linked?diveEase(u,0,1):u*u);
    Body.setPosition(body,{x,y});
    if(!linked && u===1)Body.setVelocity(body,{x:body.velocity.x*.25,y:Math.min(10,2*(target-from)/((duration-delay)*60))});
  }
  if(elapsed>=duration && (!hydro.ice?.solid || !hydro.flood))closeOceanGame();
}
function checkOceanGame(now){
  if(hydro.flood!==1 || hydro.trashCount<5 || hydro.divePlayed || drag || atlas.open || switchingMode)return;
  hydro.divePlayed=true;
  station.classList.add('diving');
  canvas.style.cursor='default';
  const player={x:width/2,y:height*.57,vx:0,vy:0};
  const plan=[];
  const kinds=['shark','tropical','whale'];
  let last;
  for(let at=1.4;at<diveDuration-2.8;){
    const choices=kinds.filter(k=>k!==last && (k!=='shark'||at<diveDuration-5.8));
    last=choices[Math.floor(Math.random()*choices.length)];
    plan.push({at,kind:last});
    if(last==='shark'){
      const second=at+sharkDuration-diveRandom(.48,.74);
      plan.push({at:second,kind:'shark'});
      at=second+sharkDuration-.27;
    }else at+=diveRandom(3.12,3.55);
  }
  if(Math.random()<.78)plan.push({at:diveRandom(7,18),kind:'octopus'});
  plan.sort((a,b)=>a.at-b.at);
  const hearts=document.querySelector('.dive-lives').children;
  oceanGame={player,plan,time:-.65,lives:hearts.length,invulnerable:0,actors:[],shots:[],bubbles:[],
    result:null,exit:0,trail:0,phase:Math.random()*6.28,nextSharkDir:Math.random()<.5?1:-1,
    meter:document.querySelector('.dive-time i'),hearts};
  updateDiveHud();
}
function updateDiveHud(){
  const g=oceanGame;
  for(let i=0;i<g.hearts.length;i++)g.hearts[i].classList.toggle('spent',i>=g.lives);
  g.meter.style.transform='scaleX('+diveClamp(1-g.time/diveDuration,0,1)+')';
}
function oceanOpacity(){
  const g=oceanGame;
  return diveEase(g.time,-.65,-.1)*(1-diveEase(g.exit,.28,diveReturnStart+.3));
}
function diveBubbles(x,y,n,speed=55){
  const g=oceanGame;
  if(reducedMotion.matches)return;
  for(let i=0;i<n;i++){
    const angle=diveRandom(0,Math.PI*2),v=diveRandom(.25,1)*speed;
    g.bubbles.push({x,y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-30,r:diveRandom(1.5,5),life:diveRandom(.35,.85)});
  }
}
function spawnDiveActor(kind){
  const g=oceanGame,p=g.player,dir=kind==='shark'?g.nextSharkDir:(Math.random()<.5?1:-1);
  const a={kind,dir,t:0,x:dir>0?-65:width+65,y:height/2,volley:0};
  if(kind==='shark'){
    g.nextSharkDir=-dir;
    // Pick the whole loop on entry so the shark never steers toward the heart.
    a.reach=width*diveRandom(.77,.91);
    a.y=a.baseY=height*diveRandom(.41,.59);
    a.upperArc=(a.baseY-50)*diveRandom(.76,1);
    a.lowerArc=(height-a.baseY-50)*diveRandom(.76,1);
    a.bend=Math.random()<.25?-dir:dir;
    a.facing=dir;
    a.angle=0;
  }else if(kind==='tropical'){
    a.baseY=diveClamp(p.y+diveRandom(-100,100),90,height-90);
  }else if(kind==='whale'){
    a.x=width/2;
    a.angle=-dir*.23;
    a.y=height+whaleRadius;
  }else{
    a.x=diveRandom(width*.25,width*.75);
    a.y=height+55;
    a.ink=Array.from({length:12},(_,i)=>({
      dx:Math.cos(i*2.4)*diveRandom(45,185),dy:Math.sin(i*2.4)*diveRandom(20,104),r:diveRandom(40,85)
    }));
  }
  g.actors.push(a);
}
function hitDivePlayer(x,y,r){
  const g=oceanGame,p=g.player;
  if(g.invulnerable>0 || g.lives<=0 || Math.hypot(p.x-x,p.y-y)>r+10)return;
  g.lives--;
  g.invulnerable=2.4;
  if(g.lives>0)diveBubbles(p.x,p.y,16,150);
}
function updateDiveShark(a,dt){
  const {x,y,dir,t}=a;
  const arc=Math.PI*Math.min(1,t/sharkDuration);
  const edge=dir>0?0:width;
  const bend=a.bend*Math.sin(2*arc);
  a.x=edge+dir*(-65+(a.reach+65)*Math.sin(arc));
  a.y=a.baseY-bend*diveLerp(a.lowerArc,a.upperArc,(bend+1)/2);
  const dx=a.x-x,dy=a.y-y;
  const speed=Math.hypot(dx,dy)||1;
  a.facing=dx<0?-1:1;
  a.angle=Math.atan2(dy*a.facing,Math.abs(dx));
  const nx=dx/speed,ny=dy/speed;
  hitDivePlayer(a.x+nx*14,a.y+ny*14,27);
  if(Math.floor(t*26)!==Math.floor((t-dt)*26))diveBubbles(a.x-nx*35,a.y-ny*35,2);
  return t<sharkDuration;
}
function updateDiveActor(a,dt){
  const g=oceanGame,p=g.player;
  a.t+=dt;
  const t=a.t,dir=a.dir,edge=dir>0?0:width;
  if(a.kind==='shark')return updateDiveShark(a,dt);
  if(a.kind==='tropical'){
    a.x=edge+dir*(-40+137*(diveEase(t,0,.64)-diveEase(t,2.35,3.1)));
    a.y=a.baseY+Math.sin(t*3)*49;
    if(a.volley<2 && t>=.83+a.volley*1.02){
      const x=a.x+dir*24,y=a.y;
      const aim=Math.atan2(p.y-y,p.x-x);
      const speed=215+g.time*2;
      for(let i=-3;i<=3;i++){
        const angle=aim+i*.29;
        g.shots.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,gravity:0,r:8});
      }
      a.volley++;diveBubbles(x,y,7);
    }
    if(t>.6)hitDivePlayer(a.x,a.y,21);
    return t<3.12;
  }
  if(a.kind==='whale'){
    const r=whaleRadius;
    const rise=diveEase(t,.65,1.44)-diveEase(t,2.72,3.7);
    a.y=height+r*(1-1.31*rise);
    if(t>1){
      hitDivePlayer(a.x+dir*r*.53,a.y+r*.17,r*.46);
      hitDivePlayer(a.x-dir*r*.12,a.y+r*.43,r*.42);
      hitDivePlayer(a.x-dir*r*.77,a.y-r*.18,r*.16);
    }
    if(a.volley<4 && t>=1.49+a.volley*.26){
      const x=a.x+dir*r*.37,y=a.y-r*.86;
      for(let i=-2;i<=2;i++){
        g.shots.push({x,y,vx:i*123+Math.sin(a.volley*1.6)*23,
          vy:-414+Math.abs(i)*55+a.volley*10,gravity:392,r:10});
      }
      a.volley++;diveBubbles(x,y,11,118);
    }
    return t<3.72;
  }
  a.y=height+50-163*(diveEase(t,0,.67)-diveEase(t,1.32,2.05));
  if(t>=.7 && !a.inkStart){
    a.inkStart={x:p.x,y:diveClamp(p.y,96,height-96)};
    diveBubbles(a.x,a.y,12);
  }
  return t<3.55;
}
function stepOceanGame(dt){
  const g=oceanGame,p=g.player;
  for(const b of g.bubbles){
    b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy-=60*dt;
  }
  g.bubbles=g.bubbles.filter(b=>b.life>0);
  if(g.result){
    g.exit+=dt;
    if(g.exit>=diveReturnStart)stepOceanReturn(g);
    return;
  }
  g.time+=dt;
  g.invulnerable=Math.max(0,g.invulnerable-dt);
  const keys=new Set(diveInputs.values());
  const axis=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
  const current=36*Math.sin(g.time*1.7+g.phase)+17*Math.sin(p.y*.035+g.time);
  const buoyancy=132+28*Math.cos(g.time*2.3+p.x*.009);
  const vertical=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
  const thrust=vertical*(vertical>0?380:175);
  p.vx+=(axis*340+current-p.vx)*(1-Math.exp(-12*dt));
  p.vy+=(thrust-buoyancy-p.vy)*(1-Math.exp(-9*dt));
  p.x=diveClamp(p.x+p.vx*dt,21,width-21);
  p.y=diveClamp(p.y+p.vy*dt,20,height-20);
  if(p.x===21 || p.x===width-21)p.vx=0;
  if(p.y===20 || p.y===height-20)p.vy=0;
  g.trail-=dt;
  if(g.trail<=0){
    diveBubbles(p.x-p.vx*.045,p.y+9,1,25);g.trail=.065;
  }
  while(g.plan.length && g.time>=g.plan[0].at)spawnDiveActor(g.plan.shift().kind);
  g.actors=g.actors.filter(a=>updateDiveActor(a,dt));
  g.shots=g.shots.filter(s=>{
    s.vy+=s.gravity*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
    if(s.x < -18 || s.x>width+18 || s.y>height+18 || (s.y< -18 && !s.gravity))return false;
    hitDivePlayer(s.x,s.y,s.r*.72);
    return true;
  });
  updateDiveHud();
  if(!g.lives || g.time>=diveDuration){
    g.result=g.lives?'win':'lost';
    beginOceanReturn(g);
    releaseOceanKeys();
  }
}

// The backing canvas is twice the simulation size. Scale only sprite height to
// keep Twemoji round when the controls change the chamber's display ratio.
function diveCircle(x,y,r,fill,stroke,line=1.5){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()}
}
function diveSprite(kind,x,y,r,scaleY,dir=-1,angle=0){
  ctx.save();ctx.translate(x,y);ctx.scale(1,scaleY);ctx.rotate(angle);
  if(dir>0)ctx.scale(-1,1);
  stamp(kind,r);ctx.restore();
}
function drawDiveWater(t){
  const sea=ctx.createLinearGradient(0,0,0,height);
  sea.addColorStop(0,'#a4dfea');sea.addColorStop(.47,'#7fc6e0');sea.addColorStop(1,'#549ac1');
  ctx.fillStyle=sea;ctx.fillRect(0,0,width,height);
  if(reducedMotion.matches)t=0;
  ctx.save();
  const light=ctx.createLinearGradient(0,0,0,height*.9);
  light.addColorStop(0,'#e7ffff36');light.addColorStop(1,'#e7ffff00');
  ctx.fillStyle=light;
  for(let i=0;i<7;i++){
    const x=i*186+Math.sin(t*.45+i)*19;
    ctx.beginPath();ctx.moveTo(x,-1);ctx.lineTo(x+32+i%3*23,-1);
    ctx.lineTo(x-25,height);ctx.lineTo(x-183,height);ctx.fill();
  }
  for(let i=0;i<32;i++){
    const y=height+9-(t*(13+i%5*5)+i*81)%(height+24);
    const x=(53+i*317)%width+Math.sin(t*1.4+i)*9;
    diveCircle(x,y,1.3+i%6*.7,'#eaffff20','#d6f8fa77',1);
  }
  // Distant vegetation stays along the bottom edge, behind the play area.
  ctx.lineCap='round';
  for(let i=0;i<24;i++){
    const x=(i*317)%width,h=15+(i*19)%46;
    ctx.strokeStyle=i%2?'#277c9c44':'#236f9c33';ctx.lineWidth=6+(i%3)*3;
    ctx.beginPath();ctx.moveTo(x,height+8);
    ctx.bezierCurveTo(x-11,height-h*.56,x+9,height-h*.65,x+Math.sin(t*1.5+i)*10,height-h);ctx.stroke();
  }
  ctx.restore();
}
function drawDiveActor(a,sy){
  const {x,y,t,dir,kind}=a;
  if(kind==='shark'){
    diveSprite('dive-shark',x,y,48,sy,a.facing,a.angle);
  }else if(kind==='tropical'){
    diveSprite('dive-tropical',x,y,32,sy,dir,.09*Math.cos(t*4));
  }else if(kind==='whale'){
    diveSprite('dive-whale',x,y,whaleRadius,sy,dir,a.angle);
  }else{
    diveSprite('dive-octopus',x,y,48,sy,dir,.12*Math.sin(t*6));
  }
}
function drawDiveInk(a){
  if(!a.inkStart)return;
  const u=diveEase(a.t,.7,1.35),size=diveEase(a.t,.7,1.75);
  const x=diveLerp(a.x,a.inkStart.x,u),y=diveLerp(height-110,a.inkStart.y,u)-20*(a.t-1);
  ctx.save();ctx.globalAlpha*=.85*(1-diveEase(a.t,2.05,3.55));
  for(const blob of a.ink){
    diveCircle(x+blob.dx*size,y+blob.dy*size,(.09+.91*size)*blob.r,'#382753a8');
  }
  ctx.restore();
}
function drawOceanGame(sy){
  const g=oceanGame,p=g.player;
  ctx.save();
  ctx.globalAlpha=oceanOpacity();
  drawDiveWater(g.time+1);
  ctx.save();
  ctx.globalAlpha*=1-diveEase(g.exit,0,.34);
  for(const a of g.actors)drawDiveActor(a,sy);
  for(const s of g.shots){
    const color=s.gravity?'#1688cf':'#ff8447';
    diveCircle(s.x,s.y,s.r,color,'#fffcf2',2);
    diveCircle(s.x-2.3,s.y-2.5,s.r*.32,'#fffb');
  }
  for(const a of g.actors)if(a.kind==='octopus')drawDiveInk(a);
  for(const a of g.actors)if(a.kind==='whale' && a.t<1.05){
    const pulse=reducedMotion.matches?0:Math.sin(a.t*15);
    ctx.save();
    ctx.globalAlpha*=diveEase(a.t,0,.12)*(1-diveEase(a.t,.81,1.05));
    diveCircle(a.x,height-61,33+pulse*3,'#fff9eacc');
    diveSprite('dive-warning',a.x,height-61,23+pulse*2,sy);
    ctx.restore();
  }
  ctx.restore();
  for(const b of g.bubbles){
    ctx.save();ctx.globalAlpha*=Math.min(1,b.life*3);
    diveCircle(b.x,b.y,b.r,'#ffffff35','#e7ffffc9',1.1);ctx.restore();
  }
  const {x,y}=p;
  const exit=diveEase(g.exit,0,diveReturnStart);
  const hurt=g.invulnerable>0 && !g.result;
  const baseRadius=20+Math.sin(g.time*7)*1.1;
  let r=baseRadius*(1-.12*exit);
  let angle=p.vx*.00043*(1-exit);
  if(g.result==='win'){
    const upright=diveEase(g.exit,0,.15);
    angle=p.vx*.00043*(1-upright);
    const pulse=start=>Math.sin(Math.PI*diveClamp((g.exit-start)/.2,0,1))**2;
    const beat=reducedMotion.matches?0:2.8*pulse(.16)+2.1*pulse(.4);
    r=diveLerp(baseRadius,20,upright)+beat;
    // Keep both beats visible as the water behind the heart fades.
    ctx.globalAlpha=1-diveEase(g.exit,.6,.86);
  }else{
    ctx.globalAlpha*=1-diveEase(g.exit,.22,diveReturnStart+.08);
  }
  ctx.save();
  if(g.result!=='win')ctx.globalAlpha*=1-exit;
  const halo=ctx.createRadialGradient(x,y,r*.5,x,y,r*2.05);
  halo.addColorStop(0,'#ffffe9dc');halo.addColorStop(1,'#fff9df00');
  diveCircle(x,y,r*2.05,halo);
  ctx.restore();
  if(hurt){
    diveCircle(x,y,27+Math.sin(g.time*12)*2,'#fff5','#fff',2);
    ctx.globalAlpha*=.72+.28*Math.cos(g.time*19);
  }
  diveSprite(g.result==='lost'?'broken_heart':'heart',x,y,r,sy,-1,angle);
  ctx.restore();
}

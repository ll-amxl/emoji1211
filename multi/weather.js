'use strict';
// Durations use the simulation clock so pausing the game freezes the scene.
const weatherTypes = {
  rain_cloud: [10000,'#579cdc'], snowfall: [10000,'#93d9fa'],
  tornado: [12000,'#72909c'], sun: [10000,'#ffcf62']
};
function weatherState() {
  return reactions.weather ??= {queue:[], bursts:[], scene:null};
}
function jarWeatherKind(kind) {
  return kind==='🌧' ? 'rain_cloud' : kind;
}
function captureWeather(jar,item) {
  const kind=jarWeatherKind(item.kind);
  if (!weatherTypes[kind] || jar.contents.length || jar.capture || item.reaction) return;
  for (const p of pieces.values()) {
    if (p.contents?.[0]===kind || p.capture?.kind===kind) return;
  }
  jar.capture = {kind,elapsed:0,from:{...item.body.position}};
  world.remove(item);
}
function drawWeatherJar(jar) {
  const {body,radius:r,capture,contents} = jar;
  const t = capture ? capture.elapsed/730 : 0;
  const bounce = Math.min(1,(physics.timing.timestamp-(jar.pulse ?? -Infinity))/420);
  ctx.save();
  ctx.rotate(body.angle);
  const scale = 1+.13*Math.sin(bounce*Math.PI*2)*(1-bounce)-.06*Math.sin(t*Math.PI);
  ctx.scale(scale,scale);
  stamp(contents.length?'jar_'+contents[0]:'jar',r);
  ctx.restore();
  if (!capture) return;
  const {from,kind}=capture;
  const u=t*t*(3-2*t), arc=Math.sin(Math.PI*t);
  const x=(from.x-body.position.x)*(1-u)+Math.sin(body.angle)*r*(u*.25+arc);
  const y=(from.y-body.position.y)*(1-u)-Math.cos(body.angle)*r*(u*.25+arc)-36*arc;
  ctx.translate(x,y);
  ctx.fillStyle=weatherTypes[kind][1];
  for(let i=0;i<9;i++){
    const a=i*2.4+t*7;
    ctx.beginPath();ctx.arc(Math.cos(a)*32*arc,Math.sin(a)*22*arc,2.4*arc,0,Math.PI*2);ctx.fill();
  }
  ctx.rotate(t*3);
  stamp(kind,22*(1-u)+6*arc);
}
function emptyJar(jar) {
  const kind=jar.contents[0];
  if (!kind) return;
  const {x,y}=jar.body.position;
  const state=weatherState();
  state.bursts.push({x,y,color:weatherTypes[kind][1],age:0});
  state.queue.push({kind,x,y,age:0,dir:x<width/2?1:-1,hits:new Set()});
  world.remove(jar);
}
function gust(body,vx,vy) {
  const limit=v=>Math.max(-16,Math.min(16,v));
  Body.setVelocity(body,{x:limit(vx),y:limit(vy)});
}
function detonateWeather(p) {
  const {x,y}=p.body.position;
  weatherState().bursts.push({x,y,color:'#ffad3e',age:0,blast:true});
  world.remove(p);
  for (const {body} of pieces.values()) {
    const dx=body.position.x-x,dy=body.position.y-y;
    const power=Math.max(0,1-Math.hypot(dx,dy)/220);
    if (!body.isStatic && power) gust(body,Math.sign(dx)*11*power,-12*power);
  }
}
function advanceRain(s,dt) {
  s.rain ??= {drops:[],rings:[],wait:0,lastRipple:0};
  const rain=s.rain;
  rain.wait-=dt;
  while (rain.wait<=0) {
    rain.wait+=3+Math.random()*6;
    const depth=Math.random();
    rain.drops.push({x:Math.random()*(width+70),y:-12,
      vy:.25+.35*depth,vx:-.035-.045*depth+.024*Math.sin(s.age/1100),
      depth});
  }
  const pool=reactions.water.mainPool;
  const now=physics.timing.timestamp;
  rain.rings=rain.rings.filter(r=>s.age-r.start<300);
  rain.drops=rain.drops.filter(d=>{
    d.vy+=dt*.00045;
    d.x+=d.vx*dt;
    d.y+=d.vy*dt;
    if (d.x<0) return false;
    if (d.y<waterline(pool,d.x,now)) return true;
    if (d.x<=width && d.depth>.62 && pool.volume>0) {
      rain.rings.push({x:d.x,start:s.age});
      if (s.age-rain.lastRipple>120 && hydro) {
        hydro.impacts.push({x:d.x,time:now,strength:2+d.depth*2});
        rain.lastRipple=s.age;
      }
    }
    return false;
  });
}
function drawRain(s) {
  ctx.save();
  const alpha=ctx.globalAlpha;
  ctx.lineCap='round';
  ctx.strokeStyle='#438dc7';
  for (const d of s.rain.drops) {
    const trail=11+13*d.depth;
    ctx.lineWidth=.8+1.2*d.depth;
    ctx.globalAlpha=alpha*(.23+.42*d.depth);
    ctx.beginPath();ctx.moveTo(d.x-d.vx*trail,d.y-d.vy*trail);
    ctx.lineTo(d.x,d.y);ctx.stroke();
  }
  ctx.strokeStyle='#5cb7e6';ctx.lineWidth=1.3;
  for (const hit of s.rain.rings) {
    const u=(s.age-hit.start)/300;
    const y=waterline(reactions.water.mainPool,hit.x,physics.timing.timestamp);
    ctx.globalAlpha=alpha*(1-u);
    ctx.beginPath();ctx.ellipse(hit.x,y,2+12*u,1+2*u,0,0,Math.PI*2);ctx.stroke();
    for(const side of [-1,1]) weatherDot(hit.x+side*8*u,y-26*u*(1-u),1.6*(1-u),'#5cb7e6');
  }
  ctx.restore();
}
// The filled jar denotes ambient sunshine in the atlas. Loose suns keep
// their separate collision recipes.
const sunshineRules=new Map([
  ['ghost','puff','dispel','晴天驱散鬼魂'],
  ['seedling','tulip','bloom','向阳开花'],
  ['tulip','tulip','elongate','向阳生长'],
  ...['hungry','angry','crying','frozen','surprised','smiling','calm','slightSmile','scream','overheated','teary']
    .map(face=>[face,'happy','brighten','晴天好心情']),
  ...['ice','snowflake','snowman','snowfall'].map(k=>[k,'water','liquefy','晴天融雪'])
].map(([actor,result,effect,name])=>[actor,{
  actor,ingredient:'jar_sun',result,effect,name,weather:true,
  thermal:effect==='liquefy',duration:effect==='liquefy'?980:820
}]));
function weatherPieceKind(kind){
  return regular ? kind : randomSharedKinds.get(art[kind]?.src)||kind;
}
function advanceSunshine(scene){
  for(const p of pieces.values()){
    // Keep the existing wake-up fade, including for later naps during this sunny spell.
    if(p.sleepRemaining)p.sleepRemaining=Math.min(p.sleepRemaining,800);
    const rule=sunshineRules.get(weatherPieceKind(p.kind));
    if(!rule||p.reaction||p.cooldown||p.body===drag?.body||p.body.isStatic||p.ascent)continue;
    if(rule.effect==='elongate' && p.reactionCounts?.elongate)continue;
    const id=p.body.id;
    if(scene.hits.has(id)||scene.age<180+(id%13)*95)continue;
    // Leave the new flower eligible for its single growth step.
    if(rule.effect!=='bloom')scene.hits.add(id);
    p.reaction={rule,elapsed:0,fromSun:true,fromSurface:rule.thermal,offset:{x:0,y:-44},foodRadius:22};
  }
}
function drawSunlitPiece(p,t){
  const {kind,radius:r,reaction:{rule}}=p;
  const pulse=Math.sin(Math.PI*t), reveal=foodEase(t,.27,.83);
  ctx.save();
  ctx.shadowColor='#ffca49';
  ctx.shadowBlur=18*pulse;
  if(rule.thermal)drawThermal(p,t);
  else{
    const ghost=rule.effect==='dispel';
    ctx.translate(0,-r*pulse*(ghost ? .8 : .24));
    const size=r*(1+.13*pulse);
    stamp(kind,size,size,1-reveal);
    const out=rule.effect==='bloom'?size*(.4+.6*reveal):size;
    stamp(rule.result,out,out,reveal);
  }
  ctx.restore();
  if(reducedMotion.matches)return;
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3+t*.45;
    const d=r*(.8+t);
    weatherDot(Math.cos(angle)*d,Math.sin(angle)*d-r*.55*t,2.6*pulse,'#ffc44b');
  }
}
const snowFaceRules=new Map([...modules['reactions/ReactionRules'].yellowFaces]
  .filter(k=>k!=='angry' && k!=='overheated')
  .map(actor=>[actor,{actor,ingredient:'snowfall',result:'snowman',weather:true,
    effect:'snowCover',duration:900,name:'降雪中有机会变为雪人'}]));
const snowPackRule={actor:'snowman',ingredient:'snowfall',result:'snowman',
  effect:'snowGrow',duration:700,weather:true,name:'持续降雪使雪人长大'};
function advancePoolIce(pool,now){
  const scene=reactions.weather?.scene;
  if(scene?.kind==='snowfall' && !scene.iceBroken && !hydro.ice && pool.volume>width*2){
    hydro.ice={start:now,hits:[],trapped:new Map(),level:height-pool.volume/width};
  }
  const ice=hydro.ice;
  if(!ice)return;
  ice.level=height-pool.volume/width;
  if(scene?.kind==='sun'||pool.volume<width){
    ice.thaw??=now;
  }
  ice.opacity=foodEase(now-ice.start,0,1050)*(ice.thaw===undefined?1:1-foodEase(now-ice.thaw,0,1100));
  if(ice.thaw!==undefined && now-ice.thaw>=1100){
    delete hydro.ice;
    return;
  }
  if(ice.hits.length && now-ice.last>1300)ice.hits.length=0;
  if(!ice.solid && now-ice.start>=850 && ice.thaw===undefined){
    ice.solid=true;
    for(const p of pieces.values()){
      const {x,y}=p.body.position;
      if(!p.body.isStatic && y>ice.level+p.radius*.36)ice.trapped.set(p.body.id,{x,y});
      if(p.catch)p.catch=null;
    }
  }
}
function iceAt(point){
  const ice=hydro?.ice;
  return ice && point.y>=ice.level-6 && point.y<=height && point.x>=0 && point.x<=width;
}
function strikeIce(point){
  if(!iceAt(point))return false;
  const ice=hydro.ice,now=physics.timing.timestamp;
  const hit={x:point.x,y:Math.max(ice.level+1,point.y),time:now};
  ice.hits.push(hit);
  ice.last=now;
  if(ice.hits.length<4)return true;
  const scene=reactions.weather?.scene;
  if(scene?.kind==='snowfall')scene.iceBroken=true;
  hydro.shatter={start:now,x:hit.x,y:ice.level};
  delete hydro.ice;
  for(const mark of ice.hits)hydro.impacts.push({x:mark.x,time:now,strength:8});
  return true;
}
function supportOnIce(p,ice){
  const {body,radius}=p;
  if(body.isStatic||p.ascent)return;
  const fixed=ice.trapped.get(body.id);
  if(fixed){
    Body.setPosition(body,fixed);
    Body.setVelocity(body,{x:0,y:0});
    Body.setAngularVelocity(body,0);
  }else if(body.position.y+radius>ice.level){
    Body.setPosition(body,{x:body.position.x,y:Math.max(radius,ice.level-radius)});
    Body.setVelocity(body,{x:body.velocity.x*.985,y:body.velocity.y>1.2?-body.velocity.y*.32:Math.min(0,body.velocity.y)});
    Body.setAngularVelocity(body,body.angularVelocity*.95);
  }
}
function drawPoolIce(now){
  const ice=hydro?.ice,burst=hydro?.shatter;
  if(ice){
    ctx.save();
    const top=ice.level,depth=height-top;
    ctx.globalAlpha*=ice.opacity;
    ctx.beginPath();ctx.rect(0,top,width,depth);ctx.clip();
    const tint=ctx.createLinearGradient(0,top,0,height);
    tint.addColorStop(0,'#e5fdffed');tint.addColorStop(1,'#89c9ec96');
    ctx.fillStyle=tint;ctx.fillRect(0,top,width,depth);
    for(let i=0;i<18;i++){
      const x=i*width/17;
      ctx.beginPath();ctx.moveTo(x-48,top);ctx.lineTo(x+25,top);
      ctx.lineTo(x+Math.sin(i*7)*65,top+depth*(.45+.55*Math.abs(Math.cos(i))));
      ctx.fillStyle=i%2?'#ffffff42':'#65b7df30';ctx.fill();
      if(i%3===1 && depth>23){
        ctx.save();ctx.translate(x,top+depth*(.5+.23*Math.cos(i)));ctx.rotate(i);
        stamp('snowflake',Math.min(15,depth*.25),undefined,.53);ctx.restore();
      }
    }
    ctx.fillStyle='#fff';ctx.fillRect(0,top,width,3);
    ice.hits.forEach(({x,y,time},i)=>{
      const reach=(65+48*i)*foodEase(now-time+25,0,160);
      ctx.beginPath();
      for(let j=0;j<7;j++){
        const a=j*2*Math.PI/7+i*1.7;
        ctx.moveTo(x,y);
        for(let k=1;k<=6;k++){
          const d=reach*k/6,angle=a+.1*Math.sin(13*j+5*k);
          ctx.lineTo(x+d*Math.cos(angle),y+d*Math.sin(angle));
        }
      }
      ctx.lineWidth=4;ctx.strokeStyle='#5498be9c';ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();
    });
    ctx.restore();
  }
  if(burst){
    const t=(now-burst.start)/720;
    if(t>=1){delete hydro.shatter;return}
    ctx.save();ctx.globalAlpha*=1-t*t;
    for(let i=0;i<30;i++){
      const side=Math.sin(i*7.3);
      ctx.save();
      ctx.translate(burst.x+side*(40+230*t),burst.y+(reducedMotion.matches?0:t*(225*t-120-i%7*34)));
      ctx.rotate(i+side*t*6);
      ctx.beginPath();ctx.moveTo(-9,-5);ctx.lineTo(10,-8);ctx.lineTo(3,11);ctx.closePath();
      ctx.fillStyle='#c5efff';ctx.fill();ctx.strokeStyle='#79bde4';ctx.lineWidth=1;ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}
function advanceSnowfall(scene){
  // Schedule once per body per storm, independent of frame rate and face changes.
  const due=scene.snowDue??=new Map();
  const remaining=weatherTypes.snowfall[0]-scene.age;
  for(const p of pieces.values()){
    const growing=p.kind==='snowman';
    const rule=growing?snowPackRule:snowFaceRules.get(weatherPieceKind(p.kind));
    if(!rule || p.reaction || remaining<rule.duration)continue;
    const id=p.body.id;
    if(!growing && scene.hits.has(id))continue;
    if(growing && (p.reactionCounts?.snowGrow||0)>=3)continue;
    if(!due.has(id)){
      const wait=growing ? 1450+Math.random()*650 :
        Math.random()<.5 ? 300+Math.random()*Math.min(6800,Math.max(0,remaining-rule.duration-350)) : Infinity;
      due.set(id,scene.age+wait);
    }
    if(scene.age<due.get(id)||p.cooldown||p.body===drag?.body||p.body.isStatic||p.ascent)continue;
    due.delete(id);
    if(!growing)scene.hits.add(id);
    p.reaction={rule,elapsed:0,fromSnow:true,offset:{x:0,y:-44},foodRadius:22};
    Body.setAngularVelocity(p.body,0);
  }
}
function drawSnowCover(p,t){
  const {reaction,radius:r}=p;
  const reveal=foodEase(t,.28,.84);
  const pulse=Math.sin(Math.PI*t);
  const growing=reaction.rule.effect==='snowGrow';
  if(!reaction.fromSnow){
    const u=1-foodEase(t,0,.6);
    ctx.save();
    ctx.translate(reaction.offset.x*u,reaction.offset.y*u-r*pulse*.5);
    stamp('snowflake',reaction.foodRadius*u);
    ctx.restore();
  }
  if(!growing)stamp(p.kind,r,r,1-reveal);
  const size=r*(1+.15*pulse);
  stamp('snowman',size,size,growing?1:reveal);
  if(reducedMotion.matches)return;
  for(let i=0;i<10;i++){
    const u=Math.max(0,Math.min(1,(t-i*.033)/.68));
    ctx.save();
    ctx.translate(r*(Math.sin(i*4.1)*1.3*(1-u)+.23*Math.sin(u*6+i)),r*(-2.3+u*(2.8-i%3*.5)));
    ctx.rotate(i+u*2);
    stamp('snowflake',r*.35*Math.sin(Math.PI*u));
    ctx.restore();
  }
}
function updateWeather(dt) {
  for (const jar of pieces.values()) {
    if (!jar.capture || (jar.capture.elapsed+=dt)<730) continue;
    const ingredient=jar.capture.kind;
    jar.contents.push(ingredient);
    delete jar.capture;
    jar.pulse=physics.timing.timestamp;
    announceReaction({actor:'jar',ingredient},'jar_'+ingredient);
  }
  const state=reactions.weather;
  if (!state) return;
  state.bursts=state.bursts.filter(b=>(b.age+=dt)<720);
  if (!state.scene) state.scene=state.queue.shift();
  const s=state.scene;
  if (!s) return;
  s.age+=dt;
  const t=s.age/weatherTypes[s.kind][0];
  if(s.kind==='snowfall')advanceSnowfall(s);
  if(s.kind==='sun')advanceSunshine(s);
  if (s.kind==='rain_cloud') {
    if (!hydro) startWater();
    // The first shower must not turn seedlings on dry ground into kelp.
    s.germinationWater ??= new Map([...pieces.values()]
      .filter(p=>p.kind==='🌱'||p.kind==='seedling').map(p=>[p.body.id,hasStandingWater()]));
    // Add only this tick's rain, so scooping never gets undone by a preset level.
    s.rainVolume ??= width*height*(.3+.2*Math.random());
    const u=Math.min(1,t);
    const delivered=s.rainVolume*u*u*(3-2*u);
    hydro.target=Math.min(hydro.capacity,hydro.target+delivered-(s.delivered||0));
    s.delivered=delivered;
    hydro.drainAt=physics.timing.timestamp+60000;
  }
  if (s.kind==='rain_cloud') advanceRain(s,dt);
  if (s.kind==='sun' && hydro) {
    s.evaporation ??= Math.min(hydro.target,width*height*.15);
    const u=Math.min(1,t);
    const evaporated=s.evaporation*u*u*(3-2*u);
    hydro.target=Math.max(0,hydro.target-(evaporated-(s.evaporated||0)));
    s.evaporated=evaporated;
  }
  if (t>=1) {
    if(s.kind==='tornado')for(const p of pieces.values())if(p.vortex)releaseTornado(p);
    state.scene=null;
    return;
  }
  s.fade=Math.min(1,t*10,(1-t)*8);
  if(s.kind==='tornado'){
    s.fade=foodEase(s.age,0,650)*(1-foodEase(s.age,11400,12000));
    advanceTornado(s);
  }
}
// Adapted from Emoji-Lab/game.js. Simulation and rendering use the same funnel profile.
function tornadoProfile(scene){
  const t=scene.age/1000,pass=t<6?0:1,u=t/6-pass;
  const dir=(scene.dir||1)*(pass?-1:1);
  const r=.4*Math.min(width,height),top=r*.19+height*.016;
  const cx=(dir===1?u:1-u)*(width+2.4*r)-1.2*r;
  const mid=v=>cx+r*(.135*Math.sin(t*3.7+v*6)+.15*Math.cos(t*2+v*3)+dir*.22*v);
  const wid=v=>r*(.062+.91*Math.max(0,v)**1.54+.018*Math.sin(v*18+t*7));
  return {t,pass,u,dir,r,top,cx,mid,wid,base:height,height:height-top};
}
function releaseTornado(p,throwOut=true){
  const o=p.vortex,b=p.body;
  delete p.vortex;
  b.collisionFilter.mask=o.mask;
  Body.setStatic(b,false);
  const clamp=(v,max)=>Math.max(p.radius,Math.min(max-p.radius,v));
  Body.setPosition(b,{x:clamp(b.position.x,width),y:clamp(b.position.y,height)});
  if(throwOut){
    Body.setVelocity(b,{x:-o.dir*(165+Math.random()*245)/60,y:-(140+Math.random()*285)/60});
    Body.setAngularVelocity(b,.065*o.dir);
  }
}
function advanceTornado(s){
  const {t,pass,u,dir,r,cx,mid,wid,base,height:h}=s.funnel=tornadoProfile(s);
  s.swept??=new WeakMap();
  for(const p of pieces.values()){
    const b=p.body;
    if(!p.vortex){
      if(u>.935 || s.swept.get(p)===pass || Math.abs(b.position.x-cx)>=r*.6+p.radius)continue;
      if(b.isStatic || p.isSquare || p.hole || p.ascent || p.reaction || p.orbit || p.lift ||
         p.rod || p.bait || p.catch || p.meal || p.capture || p.castFlight || p.hookedUntil>physics.timing.timestamp ||
         hydro?.ice?.trapped.has(b.id) || ['🛸','☄','puff','dish'].includes(p.kind) ||
         (galaxyActive() && labCenters.has(p.kind)))continue;
      s.swept.set(p,pass);
      p.vortex={pass,dir,birth:t,phase:Math.random()*Math.PI*2,alt:.4+Math.random()*.45,
        x0:b.position.x,y0:b.position.y,angle:b.angle,mask:b.collisionFilter.mask};
      b.collisionFilter.mask=0;
      Body.setStatic(b,true);
    }
    const o=p.vortex,age=t-o.birth;
    if(pass!==o.pass || age>1.64 || u>.935){releaseTornado(p);continue}
    const f=foodEase(age,0,.42),v=.08+o.alt*foodEase(age,0,1.6);
    const a=age*7+o.phase,rr=wid(v)+r*.18+p.radius;
    o.depth=Math.sin(a);
    Body.setPosition(b,{
      x:o.x0*(1-f)+f*(mid(v)+Math.cos(a)*rr),
      y:o.y0*(1-f)+f*(base-v*h+o.depth*rr*.22)
    });
    Body.setAngle(b,o.angle+age*7);
  }
}
function drawTornado(s,scaleY){
  const {mid,wid,base,height,top,r,t}=s.funnel;
  const swept=[...pieces.values()].filter(p=>p.vortex).sort((a,b)=>a.vortex.depth-b.vortex.depth);
  function sprite(p){
    const {x,y}=p.body.position,scale=1+.22*p.vortex.depth;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale*scaleY);
    drawParticipant(p,scaleY);
    ctx.restore();
  }
  const noise=k=>{
    const a=Math.sin(k*115.7+1.27)*43758.5453;
    return a-Math.floor(a);
  };
  function oval(x,y,w,h,color,rot=0){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(x,y,w,h,rot,0,Math.PI*2);ctx.fill();
  }
  function stroke(points,color,size){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.lineWidth=size;ctx.strokeStyle=color;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  }
  function poly(points,color){
    ctx.fillStyle=color;ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();
  }
  for(const p of swept)if(p.vortex.depth<0)sprite(p);
  let left = [],
    right = []
  for (let i = 0; i <= 70; i++) {
    let v = i / 70,
      x = mid(v),
      y = base - height * v,
      w = wid(v)
    left.push([x - w, y])
    right.push([x + w, y])
  }
  poly([...left, ...right.reverse()], '#8899a6')
  oval(mid(1), top, wid(1), r * 0.18, '#66757f')
  for (let j = 0; j < 3; j++)
    oval(
      mid(1) + r * (0.08 * j - 0.03),
      top,
      r * (0.75 - 0.18 * j),
      r * (0.135 - 0.033 * j),
      ['#aab8c2', '#788895', '#536673'][j],
    )
  // Front halves of the helical bands, projected onto the taper of the funnel.
  for (let j = 0; j < 18; j++) {
    let v0 = 0.026 + j * 0.055,
      phase = t * (6.8 - 2 * v0) + j * 2.39
    for (let n = 0; n < 2; n++) {
      let pts = []
      for (let k = 0; k <= 40; k++) {
        let f = k / 40,
          a = phase + n * Math.PI + f * (n ? 1.48 : 2.96),
          z = Math.sin(a)
        if (z <= 0) continue
        const v = v0 + (f - 0.5) * 0.065,
          w = wid(v)
        pts.push([mid(v) + Math.cos(a) * w, base - v * height + w * 0.145 * z])
      }
      if (pts.length > 1)
        stroke(
          pts,
          n ? '#cbd8df' : j % 3 === 0 ? '#596e7a' : '#667985',
          Math.max(3.5, Math.min(height * 0.037, wid(v0) * 0.095)),
        )
    }
  }
  for (let j = 0; j < 5; j++) {
    let v = 0.16 + j * 0.18,
      a = t * (5.8 - v) + j * 2.72,
      w = wid(v)
    ctx.beginPath()
    ctx.ellipse(mid(v), base - v * height, w + r * 0.091, w * 0.26, -0.13, a, a + 1.85)
    ctx.lineWidth = Math.max(2, r * 0.024)
    ctx.strokeStyle = '#e1eff9dc'
    ctx.stroke()
  }

  for (let j = 0; j < 36; j++) {
    let v = noise(j + 3) * 0.94,
      a = t * (4 + noise(j) * 2) + 3.5 * j,
      rr = wid(v) + r * (0.09 + 0.24 * noise(j + 87))
    if (Math.sin(a) < -0.5) continue
    oval(
      mid(v) + rr * Math.cos(a),
      base - height * v + Math.sin(a) * rr * 0.17,
      r * 0.035,
      r * 0.012,
      j % 2 ? '#66757f' : '#d8e7eb',
      -0.25,
    )
  }
  for (let j = 0; j < 15; j++) {
    let a = j * 2.9 + 6 * t,
      z = noise(j + 17)
    oval(
      mid(0) + r * 0.46 * Math.cos(a),
      base - 8 - z * 13,
      r * (0.11 + z * 0.07),
      r * (0.06 + z * 0.08),
      j % 2 ? '#acbdc8' : '#ccd6dd',
    )
  }

  for(const p of swept)if(p.vortex.depth>=0)sprite(p);
}
function drawSunshine(age) {
  const t=age/weatherTypes.sun[0];
  const x=width*(reducedMotion.matches ? .78 : .22+.56*t);
  const y=105-40*Math.sin(Math.PI*t);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(reducedMotion.matches?0:t*.48);
  for(let i=0;i<12;i++){
    ctx.rotate(Math.PI/6);
    ctx.fillStyle='#ffdf7942';
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-22,280);ctx.lineTo(22,280);ctx.fill();
  }
  ctx.shadowColor='#ffcd4d';ctx.shadowBlur=24;
  stamp('sun',44);
  ctx.restore();
  if(reducedMotion.matches)return;
  const pool=reactions.water.mainPool;
  if(pool.volume>0)for(let i=0;i<25;i++){
    const u=(age/1800+i*.618)%1;
    const px=(i*137.6)%width;
    weatherDot(px+6*Math.sin(u*5+i),pool.surface(px)-u*65,2.5*Math.sin(Math.PI*u),'#fff1b9');
  }
}
function weatherDot(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function drawWeather(scaleY) {
  const state=reactions.weather;
  if (!state) return;
  const s=state.scene;
  if(s){
    ctx.save();
    ctx.globalAlpha*=s.fade;
    const {kind,age}=s;
    if(kind==='tornado'){
      ctx.fillStyle='#65859e40';ctx.fillRect(0,0,width,height);
      drawTornado(s,scaleY);
    }else{
      const color=weatherTypes[kind][1];
      const sky=ctx.createLinearGradient(0,0,0,height);
      sky.addColorStop(0,color+'55');sky.addColorStop(1,color+'09');
      ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
      if(kind==='sun')drawSunshine(age);
      else if(kind==='snowfall'){
        for(let i=0;i<135;i++){
          const y=(i*87.3+age*.048*(1+i%5*.12))%(height+32)-16;
          const x=(i*137.6+width+24*Math.sin(age*.0018+i))%width;
          weatherDot(x,y,2+i%4,i%2?'#fff':'#a8d9f5');
        }
      } else drawRain(s);

    }
    ctx.restore();
  }
  for(const b of state.bursts){
    ctx.save();ctx.translate(b.x,b.y);
    const u=b.age/720;
    ctx.globalAlpha*=1-u*u;
    if(b.blast)stamp('blast',38+56*u);
    for(let i=0;i<22;i++){
      const a=i*2.4,d=(38+i%6*16)*Math.sqrt(u);
      weatherDot(Math.sin(a)*d,Math.cos(a)*d-128*u+165*u*u,2+i%4,b.color);
    }
    if(!b.blast){
      ctx.translate(80*u,-44-185*u+235*u*u);ctx.rotate(u*8);
      ctx.fillStyle='#a67b64';ctx.fillRect(-15,-5,30,10);
    }
    ctx.restore();
  }
}

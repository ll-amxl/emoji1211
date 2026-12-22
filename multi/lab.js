'use strict';
// Emoji Lab's active recipes, grouped by tray. Each token is a pair and its result.
const labPages = [
  '⭐🔥☄ 👽🚀🛸 👽🌏🪐 🌏🔥☀ 🌏⭐🌙 🚀🪐🛰 🔥🚀💥 ☀☀🕳 🐄⭐🌌',
  '🌱💧🌷 🌱🌧🌷 🌷☀🌻 🌷❤🌹 🌷💧🪷 🌳🌷🌸 🌷❄🥀 🌱☀🌳 🌱🌱🌳 🌳🔥🪵 🥀💧🌷',
  '🌱💧🌷 🌱☀🌳 🐛🍃🦋 🐝🌷🍯 🥚☀🐣 🌷☀🌻 🌻🐝🍯 🐣🐛🐥 🥚🔥🍳 🍎🔥🥧',
  '🐟🐚🐠 🐚🐚🪸 🐚🐛🐌 🐚🍞🥐 🐠🐚🐙 🐠🐠🦈 🦈🐟🦈 🦈🐠🦈',
  '', '', // Face recipes are generated below for each theme.
  '🍞🍞🥖 🍞🧈🥐 🍞🍳🥪 🍞🥩🍔 🍞🧀🍕 🍞🍎🥧 🍞🍫🍩 🍞🔥💥'
];
const labRules=labPages.flatMap((list,page)=>list.split(' ').filter(Boolean).map(token=>{
  const [actor,ingredient,...product]=[...token];
  const result=product.join('');
  return {actor,ingredient,result,page,effect:'fusion',duration:result==='🛸'?760:520,name:result==='🛸'?'飞碟合成后悬停离场':'实验室合成'};
}));
const labGroups=[
  {name:'太空',icon:'🪐',trays:['⭐👽🚀🌏🔥☀🐄🌙💧🛰'],pages:[0]},
  {name:'植物',icon:'🌷',starter:'🌷',trays:['🌱🌷🌳💧🌧☀❄❤🔥🐟'],pages:[1]},
  {name:'生态',icon:'🐝',trays:['🌱💧☀🐝🐛🍃🥚🍎🔥'],pages:[2]},
  {name:'深海',icon:'🐳',trays:['💧🐟🐡🐳🐚☀🐛🍞⚡'],pages:[3]},
  {name:'情绪',icon:'😤',trays:['🙂😠💢😢💧❤🍎🔥😀','🙂🍄❄☀🌙⚡🍯🌹🎈','🙂😠😢😀🔥🧊❤🍎💢'],pages:[4,5]},
  {name:'面包',icon:'🍞',trays:['🍞🧈🍳🥩🧀🍎🍫🔥'],pages:[6]}
];
const emotionGroup=labGroups.findIndex(group=>group.pages.includes(5));
const labFaces=new Set();
function addFaceRecipes(page,initial,items){
  const faces=new Set([...initial]);
  // Include every reachable intermediate, even if it has no tray button.
  for(const actor of faces){
    labFaces.add(actor);
    for(const ingredient of items){
      const result=modules['reactions/ReactionRules'].faceStep(actor,ingredient);
      if(!result)continue;
      faces.add(result);
      labRules.push({actor,ingredient,result,page,effect:'fusion',duration:520,name:actor+'遇到'+ingredient});
    }
  }
}
addFaceRecipes(4,'🙂😠😢😀','💢❤💧🍎🔥🍄❄☀🌙⚡🍯🌹🎈🧊');
for(const rule of labRules){
  rule.group=labGroups.findIndex(group=>group.pages.includes(rule.page));
}
labRules.push({actor:'🐌',ingredient:'⚡',group:3,effect:'dash',duration:2400,name:'闪电蜗牛'});
labRules.push({actor:'🐟',ingredient:'🌿',group:1,result:'🐟',effect:'kelpMeal',name:'鱼吃水草长大'});
for(const rule of labRules){
  if(rule.actor==='🌱' && ['💧','🌧'].includes(rule.ingredient))rule.aquatic='🌿';
}
const labSymbols=new Set(['◀','▶',...labGroups.flatMap(g=>[g.icon,...g.trays.join('')]),
  ...labRules.flatMap(r=>[r.actor,r.ingredient,r.result||r.actor])]);


let labPage=0, trayPages=[];
const activeLabs=new Set();
function hasLab(index){return regular && activeLabs.has(index)}
function inLab(){return regular && activeLabs.size>0}
function changeLabTray(index){
  labPage=(index+trayPages.length)%trayPages.length;
  const paged=trayPages.length>1;
  slots=paged ? ['◀',...trayPages[labPage],'▶'] : [...trayPages[0]];
  station.classList.toggle('lab-play',paged);
  refreshSlots.forEach(refresh=>refresh());
  const indicators=document.querySelector('.lab-pages');
  indicators.replaceChildren(...trayPages.map((_,i)=>{
    const dot=document.createElement('i');
    if(i===labPage)dot.className='active';
    return dot;
  }));
}
const labPairs=new Map();
const faceTerminals=new Set();
for(const rule of labRules){
  rule.face=labFaces.has(rule.actor);
  if(rule.actor==='🍞')rule.duration=rule.result==='💥'?520:710;
  if(rule.face && !modules['reactions/ReactionRules'].faceStep(rule.result,rule.ingredient)){
    faceTerminals.add(rule.result+rule.ingredient);
  }
  if(rule.face && ['🧊','❄'].includes(rule.ingredient)){
    rule.effect=rule.result==='🥶'?'freeze':'cool';
    rule.duration=760;
  }
  if(rule.actor==='🥶' && rule.ingredient==='🔥'){
    rule.effect='thaw';
    rule.duration=720;
  }
  for(const key of new Set([rule.actor+rule.ingredient,rule.ingredient+rule.actor])){
    if(!labPairs.has(key)) labPairs.set(key,[]);
    labPairs.get(key).push(rule);
  }
}
function labRecipe(a,b){
  return labPairs.get(a+b)?.find(r=>hasLab(r.group));
}
function labResize(p,r){
  const ratio=r/p.radius;
  Body.scale(p.body,ratio,ratio);
  p.radius=r;
  const {x,y}=p.body.position;
  Body.setPosition(p.body,{x:Math.max(r,Math.min(width-r,x)),y:Math.max(r,Math.min(height-r,y))});
}
function labPush(p,power){
  const {x,y}=p.body.position;
  for(const q of pieces.values()){
    if(q===p||q.body.isStatic) continue;
    const dx=q.body.position.x-x,dy=q.body.position.y-y;
    const d=Math.hypot(dx,dy)||1, force=power*Math.max(0,1-d/260);
    if(force) Body.setVelocity(q.body,{x:dx/d*force,y:dy/d*force-force*.48});
  }
  (reactions.foodBursts??=[]).push({x,y,radius:p.radius,start:physics.timing.timestamp});
}
function tapLabPiece(p){
  if(!p||p.reaction) return;
  if(hasLab(1) && tapGarden(p)) return;
  if(p.kind==='🎈'){
    labPush(p,3);
    world.remove(p);
  } else if(p.kind==='🌷'){
    p.closed=!p.closed;
    p.popElapsed=0;
    if(!p.closed) labPush(p,2);
  }
}
function labContact(a,b,recipe){
  if(!labSymbols.has(a.kind) && !labSymbols.has(b.kind))return false;
  if(a.reaction||b.reaction||a.meal||b.meal) return true;
  if(hasLab(0) && spaceContact(a,b))return true;
  if(recipe) return false;
  // A completed face must not consume lightning or attach to another balloon.
  if(faceTerminals.has(a.kind+b.kind)||faceTerminals.has(b.kind+a.kind))return true;
  const now=physics.timing.timestamp;
  for(const [p,q] of [[a,b],[b,a]]){
    if(!hasLab(3) && p.kind==='⚡' && q.kind!=='⚡' && !q.body.isStatic){
      world.remove(p);q.charge=now+2400;
      Body.setVelocity(q.body,{x:q.body.position.x<width/2?12:-12,y:-11});
      return true;
    }
    if(p.kind==='🌵' && q.kind==='🎈'){tapLabPiece(q);return true}
    if(q.body.isStatic) continue;
    if((p.kind==='🌵'||(p.kind==='🍄'&&q.body.position.y<p.body.position.y-12)) && !(q.bounced>now)){
      Body.setVelocity(q.body,{x:(q.body.position.x-p.body.position.x)*.1,y:-13});
      p.popElapsed=0;q.bounced=now+350;return true;
    }
    if(p.kind==='🎈' && !p.load && !['🎈','🌵'].includes(q.kind) && !q.lift){
      p.load=q;q.lift=p;return true;
    }
    if((p.kind==='🐡'||p.kind==='🐙') && !(p.bounced>now)){
      p.bounced=now+2700;
      if(p.kind==='🐡') labPush(p,9);
      else {p.ink=now;Body.setVelocity(p.body,{x:2,y:-7});}
    }
  }
  return true;
}
function finishLabReaction(p,rule){
  p.emotionBurst=false;
  const now=physics.timing.timestamp;
  const {x,y}=p.body.position;
  if(p.kind==='🌌'){
    if(!galaxyActive())reactions.galaxy={x,y,radius:p.radius,start:now};
    world.remove(p);
    return;
  }
  if(p.kind==='🕳'){
    if(!p.hole)pinHole(p);
    p.born=now;
    p.radius=42;
    return;
  }
  const lucky=[...pieces.values()].find(q=>q!==p && q.kind==='🍀' && !q.reaction && !q.body.isStatic);
  if(lucky){
    world.remove(lucky);
    const twin=world.spawn(Math.min(width-24,x+48),y,p.kind);
    twin.popElapsed=0;Body.setVelocity(twin.body,{x:5,y:-6});
  }
  p.born=now;
  p.altitude=undefined;
  p.closed=false;
  p.popElapsed=55;
  p.orbit=null;
  p.charge=0;
  p.nextFruit=now+3600;
  if(hasLab(1))p.pollen=now;
  const sizes={'😠':27,'😤':34,'😡':43,'🤬':52,'😍':30,'🥰':36,'😭':34,'🪐':35,'☄':16,'🛸':46,'🌳':42,'🦈':35,'🐳':37};
  const grow=rule.actor===rule.result && '🐥🐟🐛🍄🐡🦈'.includes(p.kind);
  labResize(p,grow?Math.min(55,p.radius+8):sizes[p.kind]||22);
  if(p.kind==='🛸'){
    delete p.popElapsed;
    p.body.collisionFilter.mask=0;
    p.dir=x<width/2?1:-1;
    Body.setAngle(p.body,0);
    Body.setAngularVelocity(p.body,0);
    return;
  }
  if(!p.body.isStatic) Body.setVelocity(p.body,{x:x<width/2?2:-2,y:-5});
  if(p.kind==='☄'){p.hits=0;Body.setVelocity(p.body,{x:x<width/2?10:-10,y:-6})}
  if(p.kind==='💥'){p.exploded=true;labPush(p,15)}
  if(p.kind==='🌙'||p.kind==='🛰'){
    const center=world.spawn(Math.min(width-110,Math.max(110,x)),height*.48,p.kind==='🌙'?'🌏':'🪐');
    if(galaxyActive())bindLabOrbit(p,center,-Math.PI/2);
  }
}
const labCenters=new Set(['🌏','🪐','☀','🌙','sun','moon']);
const orbitBodies=new Set([...labCenters,'⭐','🛰','🚀','👽','alien']);
function galaxyActive(){
  return !!reactions.galaxy && reactions.galaxy.end===undefined;
}
function startWeightlessness(hole,now){
  const duration=8000+Math.random()*4000;
  reactions.weightless={start:now,end:now+duration,...hole.body.position};
}
function canDrift(p){
  return !p.body.isStatic && !p.hole && !p.ascent && !p.lift && !p.castFlight &&
    !['🛸','☄','🎈','flyingMoney','rider','puff'].includes(p.kind) &&
    !hydro?.ice?.trapped.has(p.body.id);
}
function endWeightlessness(){
  if(!reactions.weightless)return;
  delete reactions.weightless;
  for(const p of pieces.values()){
    if(p.orbit?.temporary)p.orbit=null;
    if(labCenters.has(p.kind)){
      // Re-anchor near the new position instead of snapping back across the arena.
      delete p.altitude;
      if(!p.body.isStatic && !p.orbit){
        Body.setVelocity(p.body,Matter.Vector.mult(p.body.velocity,.48));
        Body.setAngularVelocity(p.body,p.body.angularVelocity*.4);
      }
      continue;
    }
    if(p.orbit || !canDrift(p))continue;
    const v=p.body.velocity;
    Body.setVelocity(p.body,{x:v.x*.55,y:Math.max(1,v.y*.5)});
    Body.setAngularVelocity(p.body,p.body.angularVelocity*.5);
  }
}
function applyWeightlessness(now){
  const field=reactions.weightless;
  if(!field)return;
  if(now>=field.end || !galaxyActive()){endWeightlessness();return}
  for(const p of pieces.values()){
    if(p.orbit || !canDrift(p))continue;
    const b=p.body;
    // Cancel gravity only for free bodies. Flight paths and orbits control their own velocity.
    b.force.y-=b.mass*physics.gravity.y*physics.gravity.scale;
    if(p.driftStart!==field.start){
      p.driftStart=field.start;
      const direction=b.position.y<height*.25?1:-1;
      Body.setVelocity(b,{x:b.velocity.x*.45+(Math.random()-.5)*3.4,
        y:b.velocity.y*.2+direction*(1.4+Math.random()*1.6)});
      Body.setAngularVelocity(b,(Math.random()-.5)*.065);
    }
    const phase=now*.0015+b.id*2.4;
    const dragCompensation=b.frictionAir*.78;
    Body.setVelocity(b,{
      x:b.velocity.x*(1+dragCompensation)+.009*Math.cos(phase),
      y:b.velocity.y*(1+dragCompensation)+.009*Math.sin(phase)
    });
    Body.setAngularVelocity(b,b.angularVelocity*.998+.00028*Math.sin(phase*.6));
  }
}
function drawWeightlessness(now,scaleY){
  const field=reactions.weightless;
  if(!field)return;
  const remaining=(field.end-now)/(field.end-field.start);
  ctx.save();
  if(!reducedMotion.matches){
    ctx.save();
    ctx.translate(field.x,field.y);
    ctx.scale(1,scaleY);
    const reach=Math.hypot(Math.max(field.x,width-field.x),Math.max(field.y,height-field.y)/scaleY);
    for(let i=0;i<3;i++){
      const t=(now-field.start-i*130)/950;
      if(t<0||t>1)continue;
      ctx.globalAlpha=.85*(1-t);
      ctx.lineWidth=1+5*(1-t);
      ctx.strokeStyle=i===1?'#bcabff':'#a4f6ff';
      ctx.beginPath();ctx.arc(0,0,reach*(1-(1-t)**2),0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  ctx.lineWidth=3*scaleY;
  ctx.lineCap='round';
  ctx.strokeStyle=remaining<.18?'#ffe6ad':'#92ecff';
  ctx.beginPath();ctx.moveTo(width*.5-width*.17*remaining,height-9*scaleY);
  ctx.lineTo(width*.5+width*.17*remaining,height-9*scaleY);ctx.stroke();
  ctx.restore();
}
const galaxyClose=document.querySelector('.galaxy-close');
galaxyClose.addEventListener('click',()=>{
  if(!galaxyActive())return;
  reactions.galaxy.end=physics.timing.timestamp;
  endWeightlessness();
  galaxyClose.hidden=true;
  for(const p of pieces.values()){
    delete p.orbitGlow;
    if(!p.orbit && p.altitude===undefined)continue;
    p.orbit=null;
    delete p.altitude;
    if(!p.body.isStatic)Body.setVelocity(p.body,Matter.Vector.mult(p.body.velocity,.28));
  }
});
function drawGalaxy(scaleY){
  const g=reactions.galaxy,now=physics.timing.timestamp;
  const duration=reducedMotion.matches?0:1100;
  const age=g?now-g.start:0;
  const hidden=!galaxyActive() || gameScreen.hidden || age<duration*.65;
  if(galaxyClose.hidden!==hidden)galaxyClose.hidden=hidden;
  if(!g || gameScreen.hidden)return;
  const fade=g.end===undefined?1:1-foodEase(now-g.end,0,350);
  if(!fade){delete reactions.galaxy;return}
  const t=duration?foodEase(age,80,duration):1;
  const r=g.radius+(Math.max(width,height/scaleY)*.53-g.radius)*t;
  ctx.save();
  ctx.globalAlpha=fade;
  ctx.translate(g.x+(width/2-g.x)*t,g.y+(height/2-g.y)*t);
  ctx.scale(1,scaleY);
  stamp('🌌',r);
  ctx.restore();
  if(t<.45)return;
  ctx.save();
  ctx.globalAlpha=fade*foodEase(t,.45,1);
  const sky=ctx.createLinearGradient(0,0,width,height);
  sky.addColorStop(0,'#101536ec');
  sky.addColorStop(.52,'#332159bb');
  sky.addColorStop(1,'#111b40ed');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,width,height);
  const clock=reducedMotion.matches?0:age*.001;
  for(let i=1;i<=105;i++){
    const px=width*((i*.618034)%1),py=height*((i*i*.17321)%1);
    const light=.75+.25*Math.sin(clock*1.6+i*3.7);
    weatherDot(px,py,(i%9===0?1.85:.93)*light,i%4?'#f4ecffbd':'#9ddcffc9');
  }
  ctx.restore();
}
function stepLab(now){
  const list=[...pieces.values()];
  const free=p=>pieces.has(p.body.id)&&!p.reaction&&!p.body.isStatic;
  const galaxy=galaxyActive();
  const pool=reactions.water.mainPool;
  updateLabParticles(pool,now);
  if(hasLab(1)) gardenGestures(now);
  const near=(p,types,limit)=>list.find(q=>q!==p&&types.includes(q.kind)&&pieces.has(q.body.id)&&
    Matter.Vector.magnitude(Matter.Vector.sub(q.body.position,p.body.position))<limit);
  for(const p of list){
    const {body,kind:k,radius:r}=p;
    if(k==='🕳'){
      if(!p.hole)pinHole(p);
      stepHole(p,list,now);
      continue;
    }
    if(!free(p)||p.sleepRemaining||p.reaction?.rule.effect==="sleep"){p.orbit=null;p.altitude=undefined;continue}
    if(hasLab(1) && k==='🌳' && r<40 && !p.grown){
      p.grown=true;labResize(p,42);p.popElapsed=60;
    }
    const {x,y}=body.position;
    const age=now-(p.born??=now);
    const phase=body.id+now*.003;
    const move=(vx,vy)=>Body.setVelocity(body,{x:vx,y:vy});
    if(k==='🛸'){updateLabSaucer(p,list,now);continue}
    if(p.lift && (!pieces.has(p.lift.body.id)||p.lift.kind!=='🎈')) p.lift=null;
    if(k==='🎈'){
      if(p.load && (!free(p.load)||p.load.lift!==p)) {p.load.lift=null;p.load=null}
      move(Math.sin(phase)*.46,y>r+5?-2:-.28);
      if(p.load){
        const q=p.load.body;
        Body.setVelocity(q,{x:(x-q.position.x)*.21,y:(y+r+p.load.radius+6-q.position.y)*.23-.28});
      }
      continue;
    }
    if(p.lift)continue;
    if(p.charge>now && body.speed>0) Body.setSpeed(body,12);
    if(k==='☄'){
      recordCometTrail(p,now);
      if(x<r+4||x>width-r-4||y<r+4||y>height-r-4){
        if(!(p.bounced>now)){p.hits=(p.hits||0)+1;p.bounced=now+160}
        if(p.hits>=5){labPush(p,4);world.remove(p);continue}
      }
      move(x<r+4?10:x>width-r-4?-10:body.velocity.x,y<r+4?7:y>height-r-4?-7:body.velocity.y-.28);
      Body.setSpeed(body,11);continue;
    }
    if(galaxy && (orbitBodies.has(k) || (reactions.weightless && canDrift(p))) && orbitStep(p,list,now))continue;
    if(galaxy && !reactions.weightless && labCenters.has(k)){
      const margin=orbitRadius[k]+22;
      const altitude=p.altitude??=Math.max(margin,Math.min(height-margin,y));
      const target=altitude+(reducedMotion.matches?0:5*Math.sin(now*.0016+body.id));
      move(body.velocity.x*.96,Math.max(-4,Math.min(4,(target-y)*.06))-.28);
      Body.setAngularVelocity(body,body.angularVelocity*.94);
    }
    if(k==='🤬' && age>2000 && !p.emotionBurst){
      p.emotionBurst=true;labPush(p,16);p.popElapsed=0;
    }
    if(k==='🥰' && age>1300 && !p.emotionBurst){
      p.emotionBurst=true;p.popElapsed=0;
      for(let i=-2;i<=2 && pieces.size<55;i++)Body.setVelocity(world.spawn(x,y,'❤').body,{x:i*4,y:-9+Math.abs(i)});
    }
    if(k==='💥' && age>2200 && p.exploded){world.remove(p);continue}
    labWaterMotion(p,now,pool);
    if(hasLab(1)) gardenStep(p,now);
    if(!hasLab(1) && k==='🌳' && y>height-r-5 && now>p.nextFruit && pieces.size<45){
      const fruit=world.spawn(x,y-r-24,Math.random()<.7?'🍎':'🍃');
      Body.setVelocity(fruit.body,{x:Math.random()*9-4.5,y:-7});p.nextFruit=now+5500;
    }
    if(k==='🌻'){
      const sun=near(p,'☀',width);
      if(sun){
        const angle=Math.atan2(sun.body.position.x-x,y-sun.body.position.y);
        const delta=angle-body.angle;
        Body.setAngle(body,body.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*.1);
        Body.setAngularVelocity(body,0);
      }
    }
    if(k==='🐝'||k==='🐛'){
      const target=near(p,k==='🐝'?'🌷🌻':'🍃',width);
      if(target){
        const d=Matter.Vector.sub(target.body.position,body.position);
        move(Math.sign(d.x)*Math.min(3,Math.abs(d.x)*.13),Math.max(-4,Math.min(4,d.y*.09))-.28);
      }else if(k==='🐝')move(1.7*Math.sin(phase),Math.cos(phase)-.28);
    }
    if('🍁🍂🍃'.includes(k)&&!p.wet&&y<height-r-4)move(1.3*Math.sin(phase),1.1);
  }
}
const labSwimmers=new Set([...'🐟🐡🐠🐳🐙🦈']);
const labSinkers=new Set([...'🐚🪸🪨🌳🌲🌴🌵🪾🪴🌿🍄💧🪷']);
function labFloats(kind){
  return !labSwimmers.has(kind)&&!labSinkers.has(kind);
}
function updateLabParticles(pool,now){
  if(drag && preview.hidden && pool.volume>0 && now>=(drag.nextWake||0)){
    const {x,y}=drag.body.position;
    const size=pieces.get(drag.body.id)?.radius||22;
    const speed=Math.hypot(drag.velocity.x,drag.velocity.y);
    if(speed>1 && Math.abs(y-waterline(pool,x,now))<size+6){
      hydro.impacts.push({x,time:now,strength:Math.min(12,speed*.9)});
      drag.nextWake=now+95;
    }
  }
  hydro.spray ??= [];
  hydro.spray=hydro.spray.filter(d=>{
    const t=(now-d.start)/1000;
    d.x=d.x0+Math.sin(t*5+d.x0)*4;
    d.y=d.y0+(d.tear ? 90*t+680*t*t : -d.speed*t);
    const surface=waterline(pool,d.x,now);
    if (d.tear ? d.y<surface : d.y>surface) return t<3;
    if(d.tear){
      hydro.target=Math.min(pool.capacity,hydro.target+690);
      hydro.drainAt=now+60000;
      hydro.impacts.push({time:now,x:d.x,strength:3.5});
    }
    return false;
  });
}
function labWaterMotion(p,now,pool){
  const {body,kind:k,radius:r}=p;
  const {x,y}=body.position;
  const surface=waterline(pool,x,now);
  const depth=height-surface;
  const phase=now*.002+body.id;
  if(k==='😭' && !(p.tear>now)){
    p.tear=now+1050;
    for(const side of [-1,1]) {
      const x0=x+side*r*.48;
      hydro.spray.push({x0,x:x0,y0:y+r*.32,y:y+r*.32,tear:true,start:now});
    }
  }
  if(!pool.volume) { p.wet=false; return; }
  const wet=y+r>=surface;
  if(wet!==!!p.wet && Math.abs(body.velocity.y)>1.5){
    hydro.impacts.push({time:now,x,strength:Math.min(13,Math.abs(body.velocity.y)*1.25)});
  }
  p.wet=wet;
  if(!wet)return;
  if(k==='🥀'){p.kind='🌷';p.popElapsed=0}
  if(k==='🪷'){
    const target=surface-r*.28;
    Body.setVelocity(body,{x:.45*Math.sin(phase),y:Math.max(-3,Math.min(3,(target-y)*.12))-.28});
    Body.setAngle(body,.08*Math.sin(phase));Body.setAngularVelocity(body,0);
  }
  if(!labSwimmers.has(k)||y<surface||depth<2*r)return;
  if(!p.direction||x<r+10||x>width-r-10)p.direction=x<width/2?1:-1;
  const speed={'🐟':1.85,'🐡':.8,'🐠':2.15,'🐳':1.2,'🐙':.58,'🦈':3.2}[k];
  const layer=k==='🐙' ? .8 : k==='🐳' ? .24 : .5;
  const target=surface+r+(depth-2*r)*(layer+Math.min(layer,1-layer)*.83*Math.sin(phase*.71));
  const pulse=k==='🐙'?Math.sin(phase*2)**6:0;
  const vy=Math.max(-2.6,Math.min(2.6,(target-y)*.065-pulse));
  Body.setVelocity(body,{x:p.direction*speed*(1+.22*Math.sin(phase*2)),y:vy-.28});
  Body.setAngle(body,p.direction*vy*.07+.06*Math.sin(phase*3));
  Body.setAngularVelocity(body,0);
  if(!reducedMotion.matches && !(p.breathe>now) && hydro.spray.length<90){
    p.breathe=now+640+Math.random()*970;
    const x0=x+p.direction*.65*r;
    hydro.spray.push({x0,x:x0,y0:y,y,start:now,speed:85+Math.random()*55});
  }
  if(k==='🐳' && y<=surface+2*r && !(p.spout>now)){
    p.spout=now+2900;
    const spray=pool.take(x,Math.min(120,pool.volume));
    hydro.impacts.push({time:now,x,strength:7});
    for(let i=-7;i<=7;i++)reactions.water.launch(pool,x,surface-3,spray/15,i*.025,-.75+Math.abs(i)*.029);
  }
}
function drawLabWater(pool,now){
  ctx.save();
  ctx.clip();
  ctx.strokeStyle='#ffffffa6';ctx.lineWidth=1.6;
  for(let i=0;i<18;i++){
    const x=(width+i*137+14*Math.sin(now*.001+i))%width;
    const y=waterline(pool,x,now)+5+i%3*4;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+12,y+2,x+20+i%5*4,y-1);ctx.stroke();
  }
  ctx.restore();
}
const cometLifetime=270;
function recordCometTrail(p,now){
  const trails=reactions.cometTrails??=new Map();
  const id=p.body.id;
  const {x,y}=p.body.position;
  let trail=trails.get(id);
  const last=trail?.at(-1);
  if(!last || now-last.time>40 || Math.hypot(x-last.x,y-last.y)>36){
    trail=[];
    trails.set(id,trail);
  }
  trail.push({x,y,time:now,r:p.radius});
}
function drawCometTrails(now,scaleY){
  if(!reactions.cometTrails)return;
  const lifetime=reducedMotion.matches?90:cometLifetime;
  ctx.save();
  ctx.scale(1,scaleY);
  ctx.lineCap='round';
  for(const [id,trail] of reactions.cometTrails){
    while(trail.length && now-trail[0].time>lifetime)trail.shift();
    if(!trail.length){reactions.cometTrails.delete(id);continue}
    // Follow actual positions on both sides of a bounce.
    for(const [color,size,alpha] of [['#356dff',2.35,.14],['#137cff',1.58,.68],['#65d7ff',.94,.94],['#e1fbff',.42,.92]]){
      ctx.strokeStyle=color;
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i];
        const u=1-(now-b.time)/lifetime;
        ctx.globalAlpha=alpha*u;
        ctx.lineWidth=b.r*size*u;
        ctx.beginPath();
        ctx.moveTo(a.x,a.y/scaleY);
        ctx.lineTo(b.x,b.y/scaleY);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
function drawCometCore(r){
  const glow=ctx.createRadialGradient(0,0,r*.72,0,0,r*1.8);
  glow.addColorStop(0,'#6deaff');
  glow.addColorStop(.36,'#298dffbb');
  glow.addColorStop(1,'#246dff00');
  weatherDot(0,0,r*1.8,glow);
  weatherDot(0,0,r,'#fff');
}
function drawLab(){
  const now=physics.timing.timestamp;

  for(const d of hydro.spray||[]){
    if(d.tear)weatherDot(d.x,d.y,3.4,'#54b6eb');
    else {
      ctx.save();ctx.strokeStyle='#ffffffbb';ctx.lineWidth=1.3;
      ctx.beginPath();ctx.arc(d.x,d.y,1.8+(now-d.start)*.001,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
  }
  for(const p of pieces.values()){
    const {x,y}=p.body.position;
    ctx.save();
    if(hasLab(0)) paintGravity(p,now);
    if(hasLab(1)) paintGarden(p,now);
    if(p.load){
      const q=p.load.body.position;
      ctx.strokeStyle='#bb977d';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(q.x,q.y);ctx.stroke();
    }
    if(p.kind==='🤬' || p.kind==='🥰'){
      for(let i=0;i<5;i++){
        const a=now*.003+i*Math.PI*.4;
        ctx.save();
        ctx.translate(x+Math.cos(a)*(p.radius+11),y+Math.sin(a)*(p.radius+11));
        stamp(p.kind==='🤬'?'💢':'❤',7+2*Math.sin(a*3));
        ctx.restore();
      }
    }
    if(now-p.ink<1550) weatherDot(x,y,75,'rgba(59,37,87,'+.6*(1-(now-p.ink)/1550)+')');
    if(p.kind!=='☄' && p.charge>now){
      for(let i=1;i<8;i++)weatherDot(x-i*p.body.velocity.x*.7,y-i*p.body.velocity.y*.7,10-i,'#ffb34c88');
    }
    ctx.restore();
  }
}

function drawBreadFusion(piece,t){
  const {radius:r,body,reaction:{rule,offset,foodRadius}}=piece;
  const lift=foodEase(t,0,.36),land=foodEase(t,.35,.61);
  const reveal=foodEase(t,.55,.79),bounce=foodEase(t,.59,1);
  const press=Math.sin(Math.PI*foodEase(t,.46,.73));
  ctx.save();
  ctx.translate(0,r*.2*press);
  ctx.rotate(body.angle*(1-lift));
  stamp('🍞',r*(1-.12*press),undefined,1-reveal);
  ctx.restore();
  ctx.save();
  ctx.translate(offset.x*(1-lift),offset.y*(1-lift)-r*(1.35*lift-land));
  ctx.rotate(.25*Math.sin(lift*Math.PI));
  stamp(rule.ingredient,foodRadius*(1-.2*lift-.27*land),undefined,1-reveal);
  ctx.restore();
  const pop=Math.sin(Math.PI*bounce);
  const size=r*(.62+.38*reveal+.38*pop);
  stamp(rule.result,size,size,reveal);
  if(reducedMotion.matches)return;
  for(let i=0;i<10;i++){
    const side=i%2?1:-1;
    const x=side*r*(.4+bounce*(1.1+i%3*.45));
    const y=r*bounce*(2.9*bounce-2.3-i%4*.42);
    weatherDot(x,y,2.8*pop,i%3?'#e3a045':'#f9d58c');
  }
}
function updateLabSaucer(p,list,now){
  const {body,radius:r}=p;
  const {x,y}=body.position;
  const age=now-p.born;
  const eligible=q=>q && pieces.has(q.body.id) && ['🐄','cow'].includes(q.kind) &&
    !q.body.isStatic && !q.reaction && !q.lift && !q.sleepRemaining && !hydro.ice?.trapped.has(q.body.id);
  if(p.scan && !p.scan.cargo && !eligible(p.scan.target))delete p.scan;
  if(!p.scan && age<2700){
    let nearest,dist=Infinity;
    for(const q of list){
      if(!eligible(q)||list.some(s=>s.scan?.target===q))continue;
      const d=Math.hypot(q.body.position.x-x,q.body.position.y-y);
      if(d<dist){nearest=q;dist=d}
    }
    if(nearest)p.scan={target:nearest};
  }
  const scan=p.scan;
  const aim=scan?.target?.body.position;
  const tx=aim?Math.max(r,Math.min(width-r,aim.x)):x;
  const dx=tx-x;
  const altitude=height*.21+6*Math.sin(age*.004);
  if(aim && scan.start===undefined && Math.abs(dx)<32 && Math.abs(y-altitude)<24 && aim.y>y+r){
    scan.start=now;
  }
  if(aim && scan.start!==undefined && now-scan.start>=650){
    const cow=scan.target;
    scan.cargo={...aim,kind:cow.kind,angle:cow.body.angle,radius:cow.radius,start:now};
    world.remove(cow);
    delete scan.target;
  }
  const leave=scan?Math.min(p.born+6000,Math.max(p.born+3000,(scan.start??now)+2150)):p.born+3000;
  if(now>=leave && (!scan?.cargo || now-scan.cargo.start>=1100)){
    const dir=x<width/2?1:-1;
    (reactions.saucerExits??=[]).push({x,y,r,angle:body.angle,dir,start:now});
    world.remove(p);
    return;
  }
  const windup=foodEase(now,leave-300,leave);
  if(x<r+6||x>width-r-6)p.dir=x<width/2?1:-1;
  const vx=scan?Math.max(-16,Math.min(16,dx*.12)):p.dir*.8;
  Body.setVelocity(body,{x:vx-p.dir*windup*1.8,y:Math.max(-10,Math.min(6,(altitude+windup*12-y)*.09))-.28});
  Body.setAngle(body,-Math.PI/15+vx*.012+.045*Math.sin(age*.005));
  Body.setAngularVelocity(body,0);
}
function drawLabSaucer(p,scaleY){
  const {body,radius:r,scan}=p;
  const {x,y}=body.position;
  const now=physics.timing.timestamp;
  if(scan?.start!==undefined){
    ctx.save();
    ctx.scale(1,1/scaleY);
    drawBeam(0,10*scaleY,now-scan.start,2100,height-y);
    if(scan.cargo){
      ctx.translate(-x,-y);
      drawLiftedCargo(scan.cargo,x,y,scaleY,now);
    }
    ctx.restore();
  }
  const pulse=scan?.cargo?Math.sin(Math.PI*foodEase(now-scan.cargo.start,800,1190)):0;
  ctx.rotate(body.angle);
  stamp('ufoBody',r*(1+.13*pulse));
}
function drawSaucerExits(scaleY){
  const exits=reactions.saucerExits;
  if(!exits?.length)return;
  const now=physics.timing.timestamp;
  reactions.saucerExits=exits.filter(s=>now-s.start<900);
  for(const s of reactions.saucerExits){
    const t=(now-s.start)/900,travel=t*t;
    const x=s.x+((s.dir>0?width+2*s.r:-2*s.r)-s.x)*travel;
    const y=s.y-(s.y+2*s.r*scaleY)*travel;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,scaleY);
    ctx.rotate(s.angle-(s.angle+.2+s.dir*.38)*foodEase(t,0,.42));
    const r=s.r*(1-.48*travel);
    if(!reducedMotion.matches){
      for(let i=1;i<=6;i++){
        weatherDot(-s.dir*i*16*t,r*.2+i*3*t,4-i*.45,'#56cce898');
      }
    }
    stamp('ufoBody',r);
    ctx.restore();
  }
}
function drawLabFusion(piece,t){
  const {body,radius,reaction}=piece;
  const {rule,offset,foodRadius}=reaction;
  if(rule.actor==='🍞')return drawBreadFusion(piece,t);
  if(rule.result==='🛸'){
    const pull=foodEase(t,0,.58),appear=foodEase(t,.42,.78);
    const arc=Math.sin(pull*Math.PI);
    const size=radius*(1-.48*pull);
    stamp(piece.kind,size,size,1-appear);
    ctx.save();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-34*arc);
    ctx.rotate(arc*.65);
    stamp(rule.ingredient,foodRadius*(1-.48*pull),foodRadius*(1-.48*pull),1-appear);
    ctx.restore();
    const flash=Math.sin(appear*Math.PI);
    if(!reducedMotion.matches)weatherDot(0,0,38*flash,'#96efffa0');
    const r=46*(appear+.2*Math.sin(Math.PI*foodEase(t,.55,1)));
    ctx.rotate(-Math.PI/15*appear);
    stamp('ufoBody',r,r,appear);
    return;
  }
  const pull=foodEase(t,0,.62), reveal=foodEase(t,.48,.9);
  ctx.save();
  ctx.rotate(body.angle*(1-pull));
  stamp(piece.kind,radius*(1-.22*pull),radius*(1-.22*pull),1-reveal);
  ctx.restore();
  ctx.save();
  ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-20*Math.sin(Math.PI*pull));
  ctx.rotate(.55*Math.sin(Math.PI*pull));
  if(!reaction.fromRain)stamp(rule.ingredient,foodRadius*(1-.65*pull),foodRadius*(1-.65*pull),1-reveal);
  ctx.restore();
  if(rule.result==='🕳'){
    const r=29.4*reveal;
    ctx.save();
    ctx.globalAlpha*=Math.sin(Math.PI*reveal);
    ctx.strokeStyle='#a788ff';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,0,64-34*reveal,30-15*reveal,0,0,2*Math.PI);ctx.stroke();
    ctx.restore();
    stamp('🕳',r,r,reveal);
    return;
  }
  const burst=Math.sin(Math.PI*reveal);
  const size=(rule.result==='☄'?16:radius)*(.5+.5*reveal+.38*burst);
  stamp(rule.result,size,size,reveal);
  const colors=['#9385de','#88be65','#ffad43','#58bdd7','#fa887f','#ffb937','#e59563','#78abdc'];
  for(let i=0;i<7;i++){
    const angle=i*2*Math.PI/7+t*.6;
    const d=radius*(.8+reveal);
    weatherDot(Math.cos(angle)*d,Math.sin(angle)*d,2.7*burst,rule.result==='☄'?'#59caff':colors[rule.page]);
  }
}


// Orbital constraints keep satellites movable, even while their parent is dragged.
const orbitRadius={sun:155,moon:61,'☀':155,'🌏':82,'🪐':115,'🌙':61};
const orbitCapacity={sun:5,moon:2,'☀':5,'🌏':3,'🪐':4,'🌙':2};
const orbitColors={sun:'#ffd357','☀':'#ffd357','🪐':'#ffb16b','🌏':'#58daff',moon:'#ffedac','🌙':'#ffedac'};
function updateOrbitFeedback(now){
  for(const p of pieces.values()){
    if(!labCenters.has(p.kind)||p.reaction){
      delete p.orbitGlow;
      continue;
    }
    const count=orbitMembers(p).length;
    const state=p.orbitGlow??={level:0,full:false};
    state.count=count;
    const full=count>=orbitCapacity[p.kind];
    if(full&&!state.full)state.start=now;
    state.full=full;
    state.level=reducedMotion.matches?Number(full):
      Math.max(0,Math.min(1,state.level+(full?step/370:-step/280)));
  }
}
function drawFullOrbit(p){
  const {kind,body,radius:r,orbitGlow:state}=p;
  const now=physics.timing.timestamp;
  const elapsed=now-state.start;
  const pulse=reducedMotion.matches?0:Math.sin(Math.PI*foodEase(elapsed,0,550));
  const color=orbitColors[kind],level=state.level;
  const moon=kind==='🌙'||kind==='moon';
  const sun=kind==='☀'||kind==='sun';
  ctx.save();
  ctx.rotate(body.angle);
  ctx.scale(1+.13*pulse*level,1+.13*pulse*level);
  ctx.save();
  ctx.globalAlpha*=level;
  ctx.strokeStyle=color;
  ctx.shadowColor=color;
  ctx.shadowBlur=10;
  if(sun){
    if(!reducedMotion.matches){
      const wave=foodEase(elapsed,0,1080);
      ctx.save();
      ctx.globalAlpha*=1-wave;
      ctx.lineWidth=4-3*wave;
      ctx.beginPath();ctx.arc(0,0,r+orbitRadius[kind]*wave,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth=2.2;
    ctx.lineCap='round';
    for(let i=0;i<16;i++){
      ctx.rotate(Math.PI/8);
      const flicker=reducedMotion.matches?0:3*Math.sin(now*.004+i*4);
      ctx.beginPath();ctx.moveTo(r+3,0);ctx.lineTo(r+9+flicker+7*pulse,0);ctx.stroke();
    }
  }else if(kind==='🪐'){
    ctx.rotate(-.55);
    ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,0,r*1.38,r*.36,0,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<21;i++){
      const a=i*2.4+(reducedMotion.matches?0:now*.0012);
      const d=r*(1.42+.08*(i%3));
      weatherDot(d*Math.cos(a),d*.28*Math.sin(a),1+i%3*.4,'#fff3c9');
    }
  }else{
    ctx.lineWidth=moon?1.4:3.2;
    const halo=reducedMotion.matches?0:1.3*Math.sin(now*.003);
    ctx.beginPath();ctx.arc(0,0,r+3+halo,0,2*Math.PI);ctx.stroke();
  }
  ctx.restore();
  ctx.shadowColor=color;
  ctx.shadowBlur=level*14;
  stamp(kind,r,r,moon?1-level:1);
  if(moon)stamp('fullMoon',r,r,level);
  ctx.restore();
}
const earthKind=k=>k==='🌏';
function orbitDistance(c,p){
  if(earthKind(c.kind) && p.kind==='🛰') return 58;
  return orbitRadius[c.kind];
}
function orbitMembers(c){
  const members=[];
  for(const p of pieces.values()){
    if(p.orbit?.center===c && !p.body.isStatic && !p.reaction)members.push(p);
  }
  return members;
}
// One clock per host keeps satellites on the inner and outer paths from overtaking.
function orbitAngle(c,now){
  const seed=c.body.id*2.39996;
  const speed=186/orbitRadius[c.kind]*(1+.08*Math.sin(seed));
  const t=now/1000;
  return speed*(t+.15*Math.sin(t+seed)+.035*Math.sin(1.7*t-seed));
}
function bindLabOrbit(p,c,entry){
  if(p.orbit || p.body.isStatic || p.reaction || c.reaction || !galaxyActive())return false;
  const members=orbitMembers(c),limit=orbitCapacity[c.kind];
  if(!limit || members.length>=limit)return false;
  const now=physics.timing.timestamp;
  const angle=orbitAngle(c,now);
  const dx=p.body.position.x-c.body.position.x,dy=p.body.position.y-c.body.position.y;
  const approach=entry??Math.atan2(dy,dx);
  // Keep occupied positions stable and choose the closest vacant position.
  const origin=members[0]?.orbit.origin??(approach-angle);
  const occupied=new Set(members.map(q=>q.orbit.slot));
  let slot=0,best=-Infinity;
  for(let i=0;i<limit;i++){
    if(occupied.has(i))continue;
    const score=Math.cos(origin+angle+i*2*Math.PI/limit-approach);
    if(score>best){slot=i;best=score}
  }
  const offset=origin+slot*2*Math.PI/limit;
  p.orbit={center:c,origin,slot,offset,phase:angle+offset,temporary:!orbitBodies.has(p.kind)};
  return true;
}
function spaceContact(a,b){
  if(!galaxyActive())return false;
  for(const [p,q] of [[a,b],[b,a]]){
    if(((p.kind==='☀'||p.kind==='sun')&&earthKind(q.kind))||(earthKind(p.kind)&&['🌙','moon','🛰'].includes(q.kind))){
      if(!q.orbit)bindLabOrbit(q,p);
      return true;
    }
  }
  return false;
}
function orbitStep(p,list,now){
  const {kind:k,body}=p;
  const {x,y}=body.position;
  if(!p.orbit){
    let best=Infinity,host;
    for(const c of list){
      if(c===p||!labCenters.has(c.kind)||c.reaction)continue;
      const specific=((c.kind==='☀'||c.kind==='sun') && earthKind(k))||(earthKind(c.kind)&&['🌙','moon','🛰'].includes(k));
      if(!specific&&(labCenters.has(k)||c.orbit||sceneRecipe(k,c.kind)||isWaterDrop(k)||k==='💥'))continue;
      const d=Math.hypot(c.body.position.x-x,c.body.position.y-y);
      const gap=Math.abs(d-orbitDistance(c,p));
      if((specific ? d<orbitRadius[c.kind]+42 : gap<14)&&gap<best &&
          orbitMembers(c).length<orbitCapacity[c.kind]){
        host=c;best=gap;
      }
    }
    if(host)bindLabOrbit(p,host);
  }
  if(!p.orbit)return false;
  const c=p.orbit.center;
  if(!pieces.has(c.body.id)||!labCenters.has(c.kind)||c.reaction){
    p.orbit=null;return false;
  }
  const field=reactions.weightless;
  const drifting=field && labCenters.has(k);
  const elapsed=drifting?(now-field.start)*.001:0;
  const wobble=drifting?foodEase(elapsed,0,.6)*foodEase(field.end-now,0,700):0;
  const r=orbitDistance(c,p)+wobble*9*Math.sin(elapsed*2+body.id);
  const a=p.orbit.phase=orbitAngle(c,now)+p.orbit.offset;
  const cx=c.body.position.x,cy=c.body.position.y;
  const ry=Math.min(r,Math.max(c.radius+p.radius,Math.min(cy,height-cy)-p.radius));
  const dx=cx+r*Math.cos(a)-x,dy=cy+ry*Math.sin(a)-y;
  const follow=Math.min(.23,12/Math.max(1,Math.hypot(dx,dy)));
  Body.setVelocity(body,{x:dx*follow,y:dy*follow-.28});
  Body.setAngularVelocity(body,0);
  Body.setAngle(body,k==='🛰'?a:.09*Math.sin(a)+wobble*.42*Math.sin(elapsed*1.5+body.id));
  return true;
}
function pinHole(p){
  if(drag?.body===p.body)releaseDrag();
  // Discard the contact correction left over from the two colliding suns.
  p.body.positionImpulse.x=p.body.positionImpulse.y=0;
  Body.setVelocity(p.body,{x:0,y:0});
  Body.setAngularVelocity(p.body,0);
  Body.setAngle(p.body,0);
  Body.setStatic(p.body,true);
  p.body.collisionFilter.mask=0;
  p.orbit=null;
  p.born=physics.timing.timestamp;
  p.hole={count:0};
}
function stepHole(p,list,now){
  const h=p.hole;
  if(h.end!==undefined){
    if(now-h.end>=540){
      if(galaxyActive())startWeightlessness(p,now);
      world.remove(p);
    }
    return;
  }
  if(now-p.born<340)return;
  if(h.item){
    if(now-h.item.start<600)return;
    h.item=null;
    h.last=now;
    if(++h.count===3){h.end=now;return}
  }
  if(now-(h.last??p.born)>(h.count?1450:3600)){h.end=now;return}
  const {x,y}=p.body.position;
  let target,range=270;
  for(const q of list){
    if(!pieces.has(q.body.id)||q.body.isStatic||q.reaction||q.meal||q.ascent||q.capture||
       q.kind==='🕳'||q.kind==='🌌'||hydro.ice?.trapped.has(q.body.id))continue;
    const d=Math.hypot(q.body.position.x-x,q.body.position.y-y);
    if(d<range){range=d;target=q}
  }
  if(!target)return;
  const b=target.body;
  h.item={kind:target.kind,r:target.radius,dx:b.position.x-x,dy:b.position.y-y,angle:b.angle,start:now};
  world.remove(target);
}
function drawHole(p,scaleY){
  const now=physics.timing.timestamp,h=p.hole;
  const closing=h.end!==undefined;
  const out=closing?foodEase(now-h.end,0,460):0;
  const enter=foodEase(now-p.born,0,340);
  const pulse=closing?0:Math.sin(Math.PI*foodEase(now-(h.last??p.born),0,320));
  const r=p.radius*(1-out)*(.7+.3*enter+.15*pulse);
  ctx.save();
  ctx.globalAlpha*=1-out;
  for(let i=0;i<3;i++){
    const t=((now-p.born)/1050+i/3)%1;
    const a=r*(1.05+.65*(1-t));
    ctx.strokeStyle='rgba(130,109,215,'+(.6*Math.sin(t*Math.PI))+')';
    ctx.lineWidth=1.6;
    ctx.beginPath();ctx.ellipse(0,0,a,a*.45,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
  stamp('🕳',r,r,1-out);
  if(h.item){
    const q=h.item,t=foodEase(now-q.start,0,600);
    ctx.save();
    ctx.translate(q.dx*(1-t),q.dy*(1-t)/scaleY-18*Math.sin(Math.PI*t));
    ctx.rotate(q.angle*(1-t));
    const size=q.r*(1-t*t);
    stamp(q.kind,size,size,1-t**4);
    ctx.restore();
  }
  if(closing){
    const flash=Math.sin(Math.PI*foodEase(now-h.end,270,540));
    weatherDot(0,0,5*flash,'#af9afa');
  }
}
function paintGravity(p,now){
  const {x,y}=p.body.position;
  if(galaxyActive() && p.orbit){
    const c=p.orbit.center;
    const r=orbitDistance(c,p);
    for(let i=1;i<=8;i++){
      const a=p.orbit.phase-i*.048;
      weatherDot(c.body.position.x+r*Math.cos(a),c.body.position.y+r*Math.sin(a),2.2-i*.17,'#b898dfac');
    }
  }
  if(galaxyActive() && labCenters.has(p.kind)){
    const r=orbitRadius[p.kind];
    const ry=Math.min(r,Math.max(44,Math.min(y,height-y)-22));
    ctx.setLineDash([3,8]);ctx.strokeStyle='#e4d6ff88';ctx.lineWidth=1.35;
    ctx.beginPath();ctx.ellipse(x,y,r,ry,0,0,Math.PI*2);ctx.stroke();
    const glow=p.orbitGlow;
    if(glow?.level){
      ctx.save();
      ctx.globalAlpha*=.7*glow.level;
      ctx.strokeStyle=orbitColors[p.kind];ctx.lineWidth=2;ctx.setLineDash([]);
      ctx.stroke();
      ctx.restore();
    }
  }

}

const gardenFlowers=new Set([...'🌷🌻🌹🌸🪷','tulip']);
function tapGarden(p){
  const now=physics.timing.timestamp;
  if(p.kind==='🌧'){
    const {x,y}=p.body.position;
    weatherState().queue.push({kind:'rain_cloud',age:0,x,y,hits:new Set()});
    world.remove(p);return true;
  }

  if(gardenFlowers.has(p.kind)){
    p.closed=!p.closed;p.popElapsed=0;p.pollen=now;
    return true;
  }
  return false;
}
function gardenGestures(now){
  if(!drag||!preview.hidden)return;
  const p=pieces.get(drag.body.id);
  if(!p||p.reaction)return;
  const {y}=p.body.position;
  if(p.rooted&&y<height-p.radius-20){
    p.rooted=false;p.pollen=now;p.popElapsed=0;
    drag.velocity.y-=3;
  }
}
function gardenStep(p,now){
  const {body,kind:k,radius:r}=p;
  const {x,y}=body.position;
  const rain=reactions.weather?.scene;
  if(k==='🌧'){
    Body.setVelocity(body,{x:.35*Math.cos(now*.001),y:(65-y)*.05-.28});
    Body.setAngle(body,0);Body.setAngularVelocity(body,0);
  }
  if(k==='🥀' && rain?.kind==='rain_cloud' && !rain.hits.has(body.id) && rain.age>400+(body.id%7)*140){
    rain.hits.add(body.id);
    p.kind='🌷';p.popElapsed=0;p.pollen=now;labResize(p,22);
  }
  if(['🌳','🌻','🌱','🌷','🌹','seedling','tulip'].includes(k)&&y>height-r-6){
    p.rooted=true;
    if(k!=='🌻'){
      Body.setAngularVelocity(body,0);
      Body.setAngle(body,0);
    }
  }
}
function paintGarden(p,now){
  const age=now-p.pollen;
  if(age<720){
    const {x,y}=p.body.position;
    for(let i=0;i<12;i++){
      const a=i*2.4,d=age*.09;
      weatherDot(x+Math.cos(a)*d,y+Math.sin(a)*d-age*.045,3*(1-age/720),'#ffbf45');
    }
  }
}

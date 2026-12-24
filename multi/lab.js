'use strict';
// Emoji Lab's active recipes, grouped by tray. Each token is a pair and its result.
const labPages = [
  '⭐🔥☄ 👽🚀🛸 👽🌏🪐 🌏🔥☀ 🌏⭐🌙 🚀🪐🛰 🔥🚀💥 ☀☀🕳 🐄⭐🌌',
  '🌱💧🌷 🌱🌧🌷 🌷☀🌻 🌷❤🌹 🌷❄🥀 🥀☀🌷',
  '🌱💧🌷 🌱☀🌳 🍃🐛🦋 🐝🌷🍯 🌷☀🌻 🌻🐝🍯',
  '🐚🐛🐌 🌿🐚🪸 🐟🫧🐡 🐟🐚🐠',
  '', '', // Face recipes are generated below for each theme.
  '🍞🍞🥖 🍞🧈🥐 🍞🍳🥪 🍞🥩🍔 🍞🧀🍕 🍞🍎🥧 🍞🍫🍩'
];
const labRules=labPages.flatMap((list,page)=>list.split(' ').filter(Boolean).map(token=>{
  const [actor,ingredient,...product]=[...token];
  const result=product.join('');
  const orbitHost=page===0 ? ({'🌙':'🌏','🛰':'🪐'})[result] : undefined;
  return {actor,ingredient,result,page,orbitHost,effect:'fusion',duration:result==='🛸'?760:520,name:result==='🛸'?'飞碟合成后悬停离场':'实验室合成'};
}));
const angerStages=[...'😌😤😡'];
const oceanTrash=new Set(['💩']);
const labGroups=[
  {name:'太空',icon:'🪐',trays:['⭐👽🚀🌏🔥☀🐄🌙💧🛰'],pages:[0]},
  {name:'植物',icon:'🌷',starter:'🌷',trays:['🌱🌷🍃💧🌧☀❄❤🙂'],pages:[1]},
  {name:'生态',icon:'🐝',trays:['🌱💧☀🐝🐛🍃🍎🐌🐢⚡🚀🌙'],pages:[2]},
  {name:'深海',icon:'🐟',trays:['💧🐟🦈🐳🐛🌿🐚🫧'+[...oceanTrash].join('')],pages:[3]},
  {name:'情绪',icon:'😤',starter:'😌',trays:[angerStages.join('')+'💢🍄🌹🎈'],pages:[4,5]},
  {name:'面包',icon:'🍞',trays:['🍞🧈🍳🥩🧀🍎🍫🙁'],pages:[6]}
];
const emotionGroup=labGroups.findIndex(group=>group.pages.includes(5));
const breadGroup=labGroups.findIndex(group=>group.pages.includes(6));
const labFaces=new Set();
function addFaceRecipes(page,initial,items,effect='fusion',duration=300){
  const faces=new Set([...initial]);
  // Include every reachable intermediate, even if it has no tray button.
  for(const actor of faces){
    labFaces.add(actor);
    for(const ingredient of items){
      const result=modules['reactions/ReactionRules'].faceStep(actor,ingredient);
      if(!result)continue;
      // The shared cooling recipe works even without the emotion tray.
      if(actor==='🥵' && ingredient==='💧')continue;
      faces.add(result);
      labRules.push({actor,ingredient,result,page,effect,duration,name:actor+(effect==='eat'?'吃掉':'遇到')+ingredient});
    }
  }
}
addFaceRecipes(4,['🙂','😢',...angerStages],'❤💧🔥🍄❄☀🌙🍯🌹🎈🧊');
const bakedFoods=labRules.filter(r=>r.actor==='🍞').map(r=>r.result);
addFaceRecipes(6,[...labFaces,...modules['reactions/ReactionRules'].yellowFaceGlyphs],bakedFoods,'eat',840);
const emotionSizes={'😌':22,'😤':29,'😡':37,'😍':30,'🥰':36,'😭':34};
for(let i=0;i<angerStages.length-1;i++){
  labRules.push({actor:angerStages[i],ingredient:'💢',result:angerStages[i+1],
    page:5,effect:'fusion',duration:360,name:'怒气上升'});
}
labRules.push({actor:'😡',ingredient:'💢',result:'💥',page:5,
  effect:'angerBurst',duration:1140,name:'怒气爆发'});
labRules.push({actor:'🥵',ingredient:'💢',result:'💥',page:5,
  effect:'angerBurst',duration:880,name:'热脸小范围爆炸'});
// A wave can ignite a face, but a loose 💥 sprite is not a catalyst.
const angerRelayRule={actor:'😡',ingredient:'💥',result:'💥',group:emotionGroup,
  effect:'angerBurst',duration:520,name:'红脸被怒气冲击波引爆'};
const heatRelayRule={...angerRelayRule,actor:'🥵',name:'热脸被冲击波引爆，范围较小'};
const redFaceRelays=new Map([['😡',angerRelayRule],['angry',angerRelayRule],
  ['🥵',heatRelayRule],['overheated',heatRelayRule]]);
for(const rule of labRules){
  rule.group=labGroups.findIndex(group=>group.pages.includes(rule.page));
}
// Register the same feeding rules for named pieces and the lab's emoji trays.
function registerFishMeal(groups,food,symbol,name){
  const rule={actor:'fish',ingredient:food,result:'fish',effect:'fishMeal',name,sharedLab:groups};
  for(const group of groups)labRules.push({...rule,actor:'🐟',ingredient:symbol,result:'🐟',group});
  return rule;
}
const fishMeal=registerFishMeal([3],'kelp','🌿','鱼吃水草长大');
const wormMeal=registerFishMeal([3],'caterpillar','🐛','鱼吃虫子长大');
// Both trays use the existing tulip's single growth step.
for(const [item,symbol,groups] of [['water','💧',[1,2]],['rain_cloud','🌧',[1]]]){
  const rule=modules['reactions/ReactionRules'].findRecipe('tulip',item);
  rule.sharedLab=groups;
  for(const group of groups)labRules.push({...rule,actor:'🌷',ingredient:symbol,group});
}
const treeTapRule={actor:'🌳',ingredient:'tap',result:'🍎',alternate:'🍃',effect:'pickTree',group:2,
  name:'轻点树木掉落一颗苹果或一片绿叶，概率各为50%'};
// Visits leave both participants intact, so they bypass the two-piece fusion engine.
const pollenRules=['🌷','🌻'].map(ingredient=>({actor:'🦋',ingredient,result:'🦋',group:2,
  effect:'collectPollen',name:'蝴蝶在花上短暂停留，带走花粉'}));
const pollinateRule={actor:'🦋',ingredient:'🌳',result:'🍎',group:2,
  effect:'pollinate',name:'带花粉的蝴蝶给树授粉，每只蝴蝶只能催生一颗苹果'};
// A trio is matched spatially, never registered as a two-piece contact.
const bouquetRule={choices:['🌷','🌹','🌻'],result:'💐',effect:'fusion',group:1,
  duration:880,name:'郁金香、玫瑰、向日葵中任选三朵扎成花束，可以重复'};
const bouquetRadius=29;
const bouquetFlowers=new Set([...bouquetRule.choices,'tulip']);
const bouquetGroups=[1,2,emotionGroup];
const appleTint='hue-rotate(56deg) saturate(1.2)';
const isFlutterKind=kind=>reactionKind(kind)==='butterfly'||kind==='🎀';
labRules.push({actor:'🐛',ingredient:'🍎',result:'🐛',effect:'nibbleApple',group:2,
  duration:1280,name:'虫子啃完苹果后微微泛红'});
labRules.push({actor:'🍃',ingredient:'🌷',result:'🌸',effect:'blossomRain',group:1,name:'绿叶和花化作樱花雨'});
function isSmallFish(kind){
  return reactionKind(kind)==='fish'||kind==='🐠';
}
labRules.push(
  {actor:'🐡',ingredient:'🫧',result:'🐡',group:3,effect:'puffUp',name:'河豚吸入气泡，鼓起后恢复'},
  {actor:'💩',ingredient:'🫧',result:'🫧',group:3,effect:'bubbleLift',name:'气泡包住垃圾，上浮后消散'}
);
for(const [ingredient,name] of [['🐛','虫子'],['🌿','水草']]){
  labRules.push({actor:'🐠',ingredient,result:'🐠',group:3,effect:'fishMeal',name:'热带鱼吃'+name+'长大'});
}
for(const ingredient of ['🐟','🐠']){
  labRules.push({actor:'🦈',ingredient,result:'🦈',group:3,effect:'hunt',name:'鲨鱼游入，捕食一条鱼后离场'});
}
for(const rule of labRules){
  if(rule.actor==='🌱' && ['💧','🌧'].includes(rule.ingredient))rule.aquatic='🌿';
}
const labSymbols=new Set(['◀','▶','🎀',bouquetRule.result,...labGroups.flatMap(g=>[g.icon,...g.trays.join('')]),
  ...labRules.flatMap(r=>[r.actor,r.ingredient,r.result||r.actor])]);


let labPage=0, trayPages=[];
const activeLabs=new Set();
function hasLab(index){return !regular || activeLabs.has(index)}
function inLab(){return !regular || activeLabs.size>0}
// Only an explicitly selected deep-sea theme can take over the entire screen.
function oceanChallengeEnabled(){return regular && hasLab(3)}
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
  if(rule.result==='🦋'){
    rule.duration=1540;
    rule.name='虫子藏到叶片后，叶片抖两下飞出蝴蝶，最多停留一分钟';
  }
  if(rule.actor==='🍞')rule.duration=710;
  if(rule.face && rule.result && rule.ingredient!=='💢' && !modules['reactions/ReactionRules'].faceStep(rule.result,rule.ingredient)){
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
  if(p.body.isStatic)modules['physics/resizeBody'].resizeBody(p.body,ratio,ratio);
  else Body.scale(p.body,ratio,ratio);
  p.radius=r;
  const {x,y}=p.body.position;
  Body.setPosition(p.body,{x:Math.max(r,Math.min(width-r,x)),y:Math.max(r,Math.min(height-r,y))});
}
function labPush(p,power){
  const {x,y}=p.body.position;
  pushFrom(x,y,power,p);
  (reactions.foodBursts??=[]).push({x,y,radius:p.radius,start:physics.timing.timestamp});
}
function pushFrom(x,y,power,source){
  for(const q of pieces.values()){
    if(q===source||q.body.isStatic) continue;
    const dx=q.body.position.x-x,dy=q.body.position.y-y;
    const d=Math.hypot(dx,dy)||1, force=power*Math.max(0,1-d/260);
    if(force) Body.setVelocity(q.body,{x:dx/d*force,y:dy/d*force-force*.48});
  }
}
function dropFromTree(tree,kind,rule){
  // A full chamber must not evict the tree to make room for its own fruit.
  if(!roomForDrop())return false;
  const {x,y}=tree.body.position;
  const side=x<100?1:x>width-100?-1:Math.random()<.5?-1:1;
  const lift=Math.min(tree.radius+12,Math.max(0,y-23));
  const offset=Math.sqrt((tree.radius+24)**2-lift**2);
  const drop=world.spawn(x+side*offset,y-lift,kind);
  if(!drop)return false;
  Body.setVelocity(drop.body,{x:side*2.4,y:lift>35?-3.6:0});
  drop.popElapsed=0;
  tree.shakeAt=physics.timing.timestamp;
  announceReaction(rule,kind);
  return true;
}
function tapLabPiece(p){
  if(!p||p.reaction) return;
  if(p.kind==='🌳'){
    if(!dropFromTree(p,Math.random()<.5?treeTapRule.result:treeTapRule.alternate,treeTapRule))fullFeedback();
    return;
  }
  if(hasLab(1) && tapGarden(p)) return;
  if(p.kind==='🎈'){
    labPush(p,3);
    world.remove(p);
  } else if(reactionKind(p.kind)==='tulip'){
    p.closed=!p.closed;
    p.popElapsed=0;
    if(!p.closed) labPush(p,2);
  }
}
function inflatePuffer(p,bubble){
  const now=physics.timing.timestamp;
  if(p.vortex||p.lift||hydro.ice?.trapped.has(p.body.id)||(p.body.isStatic&&p.body!==drag?.body))return false;
  if(bubble ? p.bigPuffUntil>now : p.puffUntil>now)return false;
  // A bubble can upgrade a defensive puff without resetting its visible size.
  p.puff={start:now,base:p.puff?.base??p.radius,from:p.radius,big:bubble,
    contacts:p.puff?.contacts??new Set()};
  p.puffUntil=now+2000;
  if(bubble)p.bigPuffUntil=now+2700;
  return true;
}
function touchPuffer(p,other){
  inflatePuffer(p,false);
  if(p.puff && physics.timing.timestamp-p.puff.start<860)p.puff.contacts.add(other);
}
function bounceFromPuffer(p,other,now,pool){
  const {body,radius}=other;
  if(!pieces.has(body.id)||body.isStatic||other.reaction||other.vortex||other.lift||
     other.rod||other.hookedUntil>now||other.reboundUntil>now)return;
  const {x,y}=body.position;
  const dx=x-p.body.position.x,dy=y-p.body.position.y;
  const d=Math.hypot(dx,dy)||1;
  if(d>p.radius+radius+40)return;
  // A direct hit gets a stronger kick than the ripple. Water damps it quickly.
  const wet=pool.volume>0 && y>=pool.surface(x);
  const power=(p.puff.big?12:9)*(wet?1.65:1);
  const outward=dy/d;
  // At the floor the growing body shifts upward, so a radial push alone pins the target down.
  const vertical=y>height-radius-14 ? Math.min(-.78,outward) : outward-.85*(1-Math.abs(outward));
  Body.setVelocity(body,{x:dx/d*power,y:Math.max(-21,vertical*power)});
  other.reboundUntil=now+230;
}
function stepPuffer(p,now,pool){
  const puff=p.puff;
  const age=now-puff.start;
  const peak=puff.base*(puff.big?3.28:2.18);
  const grow=foodEase(age,0,170), release=foodEase(age,860,1360);
  const bounce=reducedMotion.matches?0:.075*Math.sin(Math.PI*foodEase(age,100,320));
  const radius=puff.from+(peak-puff.from)*grow-(peak-puff.base)*release+peak*bounce;
  if(Math.abs(p.radius-radius)>.01 || age>=1360)labResize(p,age>=1360?puff.base:radius);
  if(!puff.pushed && grow>.5){
    puff.pushed=true;
    const {x,y}=p.body.position;
    pushFrom(x,y,puff.big?9:5,p);
    if(pool.volume && y+peak>=pool.surface(x))hydro.impacts.push({x,time:now,strength:puff.big?11:6});
  }
  if(puff.pushed && puff.contacts.size){
    for(const other of puff.contacts)bounceFromPuffer(p,other,now,pool);
    puff.contacts.clear();
  }
  if(age>=1360)delete p.puff;
}
function labContact(a,b,recipe,newContact){
  // A heart can disarm either face. A drink can also cool a hot face in time.
  if(a.reaction?.rule.effect==='angerBurst'||b.reaction?.rule.effect==='angerBurst'){
    const [face,item]=a.reaction?.rule.effect==='angerBurst'?[a,b]:[b,a];
    if((recipe?.relief || art[item.kind]?.src===art.heart.src) && !item.reaction && !item.cooldown && !item.vortex){
      face.reaction=undefined;
      face.cooldown=0;
      reactions.contact(face,item,world,recipe?.relief?recipe:{...labRecipe('😡','❤'),actor:face.kind,ingredient:item.kind});
    }
    return true;
  }
  // Feeding several worms is queued by the chick's own reaction engine.
  if(recipe?.effect==='grow' || (!labSymbol(a.kind) && !labSymbol(b.kind)))return false;
  if(a.reaction||b.reaction||a.meal||b.meal) return true;
  if(recipe?.effect==='puffUp'){
    const p=a.kind==='🐡'?a:b, bubble=p===a?b:a;
    if(hydro.ice?.solid||bubble.vortex||bubble.lift||(!preview.hidden&&[a,b].some(q=>q.body===drag?.body)))return true;
    if(inflatePuffer(p,true)){
      world.remove(bubble);
      announceReaction(recipe,p.kind);
    }
    return true;
  }
  if(newContact&&!recipe){
    if(a.kind==='🐡')touchPuffer(a,b);
    if(b.kind==='🐡')touchPuffer(b,a);
  }
  if(recipe?.effect==='nibbleApple'||recipe?.result==='🦋'){
    if([a,b].some(p=>p.rod||p.vortex||p.lift||hydro?.ice?.trapped.has(p.body.id)||
      (p.body===drag?.body&&!preview.hidden)))return true;
    if(recipe.effect==='nibbleApple'){
      const worm=a.kind==='🍎'?b:a, apple=worm===a?b:a;
      reactions.contact(worm,apple,world,{...recipe,result:worm.kind});
      if(worm.reaction){
        worm.crawlRight=worm.reaction.offset.x>0;
        Body.setAngularVelocity(worm.body,0);
      }
      return true;
    }
    // Keep the leaf as the physical anchor, whichever piece was dragged.
    const leaf=a.kind==='🍃'?a:b, worm=leaf===a?b:a;
    const change=worm.appleFed?{...recipe,result:'🎀',name:'吃过苹果的虫子从叶片后飞出红色蝴蝶结'}:recipe;
    reactions.contact(leaf,worm,world,change);
    if(leaf.reaction){
      leaf.reaction.wormAngle=worm.body.angle;
      leaf.reaction.faceRight=worm.crawlRight??(worm.body.position.x<leaf.body.position.x);
      Body.setAngularVelocity(leaf.body,0);
    }
    return true;
  }
  if(recipe?.effect==='blossomRain'){
    if([a,b].some(p=>p.vortex||p.lift||hydro?.ice?.trapped.has(p.body.id)||
      (p.body===drag?.body&&!preview.hidden)))return true;
    startBlossomRain(a,b);
    world.remove(a);
    world.remove(b);
    announceReaction(recipe,recipe.result);
    return true;
  }
  if(recipe?.effect==='bubbleLift'){
    if(hydro?.ice?.solid || [a,b].some(p=>p.vortex||p.lift||(p.body===drag?.body&&!preview.hidden)))return true;
    const target=a.kind==='🫧'?b:a;
    const start=physics.timing.timestamp;
    world.remove(target===a?b:a);
    (hydro.cleanups??=[]).push({...target.body.position,start});
    world.remove(target);
    announceReaction(recipe,recipe.result);
    return true;
  }
  if(a.kind==='💢'||b.kind==='💢'){
    return !recipe || [a,b].some(p=>p.vortex || p.lift || hydro?.ice?.trapped.has(p.body.id) ||
      (p.body.isStatic && p.body!==drag?.body) || (p.body===drag?.body && !preview.hidden));
  }
  if(hasLab(0) && spaceContact(a,b))return true;
  if(recipe) return false;
  // A completed face must not attach to another balloon.
  const first=labSymbol(a.kind),second=labSymbol(b.kind);
  if(first && second && (faceTerminals.has(first+second)||faceTerminals.has(second+first)))return true;
  const now=physics.timing.timestamp;
  for(const [p,q] of [[a,b],[b,a]]){
    if(p.kind==='🌵' && q.kind==='🎈'){tapLabPiece(q);return true}
    if(q.body.isStatic) continue;
    if((p.kind==='🌵'||(p.kind==='🍄'&&q.body.position.y<p.body.position.y-12)) && !(q.bounced>now)){
      Body.setVelocity(q.body,{x:(q.body.position.x-p.body.position.x)*.1,y:-13});
      p.popElapsed=0;q.bounced=now+350;return true;
    }
    if(p.kind==='🎈' && !p.load && !['🎈','🌵'].includes(q.kind) && !q.lift){
      p.load=q;q.lift=p;return true;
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
    if(twin){twin.popElapsed=0;Body.setVelocity(twin.body,{x:5,y:-6})}
  }
  p.born=now;
  p.altitude=undefined;
  p.closed=false;
  p.orbit=null;
  // Flower transformations keep the single growth step, including wilting and revival.
  if(p.kind==='🌻'||p.kind==='🌹'||p.kind==='🥀'||(p.kind==='🌷'&&rule.actor==='🥀')){
    delete p.popElapsed;
    if(hasLab(1))p.pollen=now;
    return;
  }
  if(rule===bouquetRule || rule.ingredient==='💐'){
    delete p.popElapsed;
    if(rule===bouquetRule)labResize(p,bouquetRadius);
    Body.setAngle(p.body,0);
    Body.setAngularVelocity(p.body,0);
    if(!p.body.isStatic)Body.setVelocity(p.body,{x:0,y:rule===bouquetRule?-3.4:-2.6});
    return;
  }
  if(rule.group===emotionGroup){
    delete p.popElapsed;
    return;
  }
  p.popElapsed=55;
  if(hasLab(1))p.pollen=now;
  const sizes={'🪐':35,'☄':16,'🛸':46,'🌳':42};
  const grow=rule.actor===rule.result && '🐥🐟🐛🍄'.includes(p.kind);
  labResize(p,grow?Math.min(55,p.radius+8):sizes[p.kind]||22);
  if(isFlutterKind(p.kind)){
    delete p.popElapsed;
    Body.setAngle(p.body,0);
    Body.setAngularVelocity(p.body,0);
    if(!p.body.isStatic)Body.setVelocity(p.body,{x:0,y:-3.5});
    return;
  }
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
  if(rule.orbitHost){
    const kind=rule.orbitHost;
    deliverProduct(kind,()=>{
      const center=world.spawn(Math.min(width-110,Math.max(110,x)),height*.48,kind,sizes[kind]||22);
      if(center && galaxyActive() && pieces.has(p.body.id))bindLabOrbit(p,center,-Math.PI/2);
    });
  }
}
const labCenters=new Set(['🌏','🪐','☀','🌙','sun','moon']);
const orbitBodies=new Set([...labCenters,'⭐','star','🛰','🚀','rocket','👽','alien']);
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
// Grow the collision body with the face so it stays inside the walls.
function resizeEmotion(p,active,dt){
  const {rule}=active;
  if(rule.effect==='angerBurst'){
    const elapsed=active.elapsed+dt, left=rule.duration-elapsed;
    active.initialRadius??=p.radius;
    const peak=Math.max(46,active.initialRadius*1.26);
    const squeeze=active.chain?90:140;
    const size=active.initialRadius+(peak-active.initialRadius)*foodEase(elapsed,0,rule.duration*.76);
    labResize(p,size*(1-.16*foodEase(elapsed,rule.duration-squeeze,rule.duration)));
    if(left<=(active.chain?230:360) && !active.launched){
      active.launched=true;
      const body=p.body;
      if(!body.isStatic && !p.lift && !reactions.weightless && !hydro?.ice?.trapped.has(body.id) &&
         body.position.y>height-p.radius*2.3){
        const lift=(302+Math.min(p.radius*1.96,height*.25)/.36)/60;
        Body.setVelocity(body,{x:body.velocity.x*.5,y:-lift});
      }
    }
    return;
  }
  const target=emotionSizes[labSymbol(rule.result)]||22;
  if(p.radius===target)return;
  active.initialRadius??=p.radius;
  const t=(active.elapsed+dt)/rule.duration;
  const size=active.initialRadius+(target-active.initialRadius)*foodEase(t,.21,.8);
  if(size!==p.radius)labResize(p,size);
}
function drawAngerFuse(p,scaleY){
  const {elapsed,rule,offset,foodRadius,chain}=p.reaction;
  const t=elapsed/rule.duration,pull=foodEase(elapsed,0,chain?135:210);
  const heat=reducedMotion.matches?0:pull*(.6+3.5*t*t);
  const r=p.radius, side=p.body.position.x>width-r*1.4?-1:1;
  if(chain && !reducedMotion.matches && elapsed<200){
    const pulse=elapsed/200;
    ctx.save();
    ctx.globalAlpha*=1-pulse;
    ctx.strokeStyle='#ff9b28';
    ctx.lineWidth=4*(1-pulse);
    ctx.beginPath();ctx.arc(0,0,r*(1+1.1*pulse),0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  ctx.translate(heat*Math.sin(elapsed*.085),heat*.71*Math.sin(elapsed*.103));
  ctx.save();
  ctx.rotate(p.body.angle*(1-pull)+Math.sin(elapsed*.046)*heat*.017);
  ctx.shadowColor='#ff5026';ctx.shadowBlur=heat*4;
  stamp(p.kind,r);
  ctx.restore();
  const dy=p.body.position.y<r*1.4*scaleY ? .64 : -.69;
  ctx.translate(offset.x*(1-pull)+side*r*.72*pull,offset.y*(1-pull)/scaleY+dy*r*pull);
  ctx.rotate(.22*side*pull);
  stamp('💢',foodRadius*(1-pull)+r*pull*(.37+heat*.012*Math.sin(elapsed*.018)));
}
// All descendants share one limit and timeline, even if the wave forks.
function igniteFromWave(p,w,now,dx,dy,d){
  const relay=redFaceRelays.get(p.kind);
  if(!w.chain.remaining || !relay)return false;
  const fireAt=Math.max(now+relay.duration,w.chain.nextBurst);
  w.chain.nextBurst=fireAt+210;
  w.chain.remaining--;
  p.sleepRemaining=0;
  p.reaction={
    rule:{...relay,actor:p.kind,duration:fireAt-now},
    elapsed:0,chain:w.chain,depth:w.depth+1,
    offset:{x:-dx/d*p.radius,y:-dy/d*p.radius},foodRadius:p.radius*.4
  };
  return true;
}
function burstAnger(face,now,active){
  const {x,y}=face.body.position;
  const {chain={remaining:4,nextBurst:0},depth=0}=active;
  const heat=redFaceRelays.get(active.rule.actor)===heatRelayRule;
  const strength=.82**depth*(heat ? .6 : 1);
  const r=face.radius*Math.sqrt(strength);
  const range=Math.max(width*.47,22*19)*strength;
  world.remove(face);
  (reactions.angerWaves??=[]).push({x,y,r,start:now,range,strength,chain,depth,hit:new WeakSet()});
  if(!hydro || hydro.ice?.solid || !hasStandingWater())return;
  const pool=reactions.water.mainPool, surface=waterline(pool,x,now);
  if(y<surface-22*6)return;
  hydro.impacts.push({x,time:now,strength:18*strength});
  const splash=pool.take(x,Math.min(145*strength,pool.volume*.1));
  if(splash>0)for(let i=-7;i<=7;i++){
    reactions.water.launch(pool,x,surface-3,splash/15,i*.056,-.68+Math.abs(i)*.04);
  }
}
function angerFront(wave,age){
  return wave.range*(1-(1-Math.min(1,age/620))**2);
}
function shakeAngerScene(now){
  if(reducedMotion.matches || !reactions.angerWaves?.length)return;
  const wave=reactions.angerWaves.at(-1);
  const age=now-wave.start;
  if(age>=260)return;
  const dx=-5*wave.strength*Math.sin(age*.074)*(1-age/260);
  ctx.translate(dx,dx*.57);
}
// Adapt the archive's paintMood shock to the simulation clock and canvas scale.
function drawAngerWaves(now,scaleY){
  if(!reactions.angerWaves?.length)return;
  const g=ctx,TAU=2*Math.PI,disc=weatherDot;
  const smooth=t=>foodEase(t,0,1);
  const noise=k=>{
    const a=Math.sin(k*115.7+1.27)*43758.5453;
    return a-Math.floor(a);
  };
  function arc(x,y,r,color,width,start=0,length=TAU){
    g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.arc(x,y,r,start,start+length);g.stroke();
  }
  function shape(pts,color){
    g.fillStyle=color;g.beginPath();
    for(const [x,y] of pts)g.lineTo(x,y);
    g.closePath();g.fill();
  }
  function line([[x,y],[xx,yy]],color,width){
    g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  for(const e of reactions.angerWaves){
    const {x,y,r}=e,age=now-e.start,v=Math.min(1,age/840),u=1-(1-v)**2;
    const front=angerFront(e,age),strength=1-foodEase(age,0,640);
    g.save();
    g.lineCap='round';
    g.globalAlpha*=1-foodEase(v,.5,1);
    if (strength > 0) {
      g.save()
      g.globalAlpha *= strength * (reducedMotion.matches ? .4 : 1)
      arc(x, y, front, '#ff8544', 3 + 9 * strength)
      arc(x, y, front * 0.94, '#ffcf4f', 2 + 3 * strength)
      for (let j = 0; j < 12; j++)
        arc(x, y, front * 0.81, '#ffae52', 1 + 4 * strength, 0.31 + (j * TAU) / 12, 0.25)
      g.restore()
    }
    g.translate(x,y)
    g.scale(1,scaleY)
    g.translate(-x,-y)
    if(reducedMotion.matches){
      g.translate(x,y)
      stamp('💢',r)
      g.restore()
      continue
    }
    for (let i = 0; i < 13; i++) {
      const a = (i * TAU) / 13,
        d = r * (0.5 + u * (1.24 + noise(i) * 0.77)),
        b = r * (0.43 + 0.37 * noise(i + 14)) * (1 - v)
      disc(x + Math.cos(a) * d, y + Math.sin(a) * d - v * r, b, '#f8c68d')
      disc(x + Math.cos(a) * d, y + Math.sin(a) * d - v * r, b * 0.8, '#fff1cb')
    }
    for (let j = 0; j < 3; j++) {
      const k = r * (0.5 + 1.2 * smooth(v / 0.19)) * (1 - smooth((v - 0.14) / 0.46)) * (1 - j * 0.25)
      const pts = []
      for (let i = 0; i < 26; i++) {
        const a = (i * TAU) / 26 + 0.07 * j,
          b = k * (i % 2 ? 0.88 : 1.38 + noise(i) * 0.64)
        pts.push([x + Math.cos(a) * b, y + Math.sin(a) * b])
      }
      shape(pts, ['#fa4b26', '#ffac28', '#fff383'][j])
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24 + 0.17,
        d = r * (0.48 + u * (2.1 + noise(i + 8) * 3.15)),
        dx = Math.cos(a),
        dy = Math.sin(a)
      const xx = x + dx * d,
        yy = y + dy * d + r * v * v * 1.12
      line(
        [
          [xx, yy],
          [xx + dx * r * 0.43 * (1 - v), yy + dy * r * 0.43 * (1 - v)],
        ],
        ['#f44832', '#ffa228', '#e8501c'][i % 3],
        Math.max(1, r * 0.16 * (1 - v)),
      )
    }
    g.restore();
  }
}
function advanceAngerWaves(now){
  if(!reactions.angerWaves?.length)return;
  reactions.angerWaves=reactions.angerWaves.filter(w=>{
    const age=now-w.start;
    if(age>=840)return false;
    if(age>640)return true;
    const front=angerFront(w,age);
    for(const p of pieces.values()){
      const {body}=p;
      if(w.hit.has(p)||body.isStatic||p.reaction||p.meal||p.lift||p.vortex||p.hole||p.ascent||
         p.castFlight||p.rod||p.orbit||p.kind==='🛸'||hydro?.ice?.trapped.has(body.id))continue;
      const dx=body.position.x-w.x,dy=body.position.y-w.y,d=Math.hypot(dx,dy)||1;
      if(d>w.range || d>front+p.radius)continue;
      w.hit.add(p);
      // Let a newly lit face recoil slightly without flinging it across the arena.
      const ignited=igniteFromWave(p,w,now,dx,dy,d);
      const force=(18*(1-d/w.range)**.67+2)*w.strength*(ignited ? .16 : 1);
      const lift=body.position.y>height-p.radius*2.8?-.94:dy/d*.77-.48;
      p.rooted=false;
      Body.setVelocity(body,{
        x:Math.max(-21.8,Math.min(21.8,body.velocity.x*.45+(dx/d||.2)*force)),
        y:Math.max(-20,Math.min(10.8,body.velocity.y*.3+lift*force))
      });
    }
    return true;
  });
}
function crawlToLeaf(p,list,now){
  const b=p.body,{x,y}=b.position;
  if(p.rod||p.vortex||p.orbit||p.wet||y+p.radius<height-3||Math.abs(b.velocity.y)>1.2)return;
  let dx=Infinity;
  for(const leaf of list){
    if(leaf.kind!=='🍃'||leaf.reaction||leaf.lift||leaf.vortex||!pieces.has(leaf.body.id))continue;
    const distance=leaf.body.position.x-x;
    if(Math.abs(distance)<Math.abs(dx))dx=distance;
  }
  if(!Number.isFinite(dx))return;
  const speed=.86+.24*Math.sin(now*.008+b.id);
  const goal=Math.max(-speed,Math.min(speed,dx*.045));
  if(Math.abs(dx)>3)p.crawlRight=dx>0;
  Body.setVelocity(b,{x:b.velocity.x*.64+goal*.36,y:b.velocity.y});
  Body.setAngularVelocity(b,0);
  Body.setAngle(b,Math.atan2(Math.sin(b.angle),Math.cos(b.angle))*.78);
}
const butterflyLifetime=60000;
function butterflyVisit(p,list,now){
  if(reactionKind(p.kind)!=='butterfly'||!hasLab(2)||p.pollination==='done'||now-p.born>=butterflyLifetime-2300||
    p.reaction||p.sleepRemaining||p.vortex||p.lift||hydro.ice?.trapped.has(p.body.id)||
    (drag?.body===p.body&&!preview.hidden))return;
  const carrying=p.pollination==='carrying';
  if(carrying && !reducedMotion.matches && now>=(p.nextDust??0)){
    const trail=p.pollenTrail??=[];
    trail.push({...p.body.position,time:now});
    if(trail.length>12)trail.shift();
    p.nextDust=now+50;
  }
  if(now<p.perchedUntil){
    const flower=pieces.get(p.perchId);
    if(flower&&!flower.reaction&&!flower.closed&&!flower.vortex&&
       Math.hypot(flower.body.position.x-p.body.position.x,flower.body.position.y-p.body.position.y)<p.radius+flower.radius+28)return flower;
  }
  const {x,y}=p.body.position;
  let target,nearest=310;
  for(const q of list){
    if(carrying ? q.kind!=='🌳' : !['🌷','🌻','tulip'].includes(q.kind))continue;
    if(q.reaction||q.closed||q.vortex||q.lift||!pieces.has(q.body.id)||
      hydro.ice?.trapped.has(q.body.id)||(q.body===drag?.body&&!preview.hidden))continue;
    const gap=Math.hypot(q.body.position.x-x,q.body.position.y-y)-q.radius-p.radius;
    if(gap<nearest){target=q;nearest=gap}
  }
  if(!target||nearest>7)return target;
  if(!carrying){
    p.pollination='carrying';
    p.perchId=target.body.id;
    p.perchedUntil=now+520;
    target.pollen=now;
    announceReaction(pollenRules[target.kind==='🌻'?1:0],p.kind);
    return target;
  }
  if(dropFromTree(target,'🍎',pollinateRule)){
    p.pollination='done';
    target.pollen=now;
    p.heading=x<width/2?1:-1;
  }
}
function flyButterfly(p,now,target){
  const b=p.body,{x,y}=b.position;
  const age=now-p.born, t=age/1000;
  const phase=b.id*2.4, slow=reducedMotion.matches;
  if(!p.heading||x<60||x>width-60)p.heading=x<width/2?1:-1;
  const exit=foodEase(age,butterflyLifetime-2300,butterflyLifetime-1450);
  if(exit>0)b.collisionFilter.mask=0;
  let vx=p.heading*(slow?.85:1.55+.86*Math.sin(t*1.7+phase))+
    (slow?0:.64*Math.sin(t*3.1+phase));
  const altitude=height*(.4+.18*Math.sin(t*1.12+phase)+.09*Math.sin(t*2.3));
  const bob=slow?0:12*Math.sin(t*7+phase);
  let vy=Math.max(-3.6,Math.min(2.8,(altitude+bob-y)*.056));
  if(target){
    const dx=target.body.position.x-x;
    // Fly up out of the flowers, then settle just above the next blossom or crown.
    const arc=Math.min(90,Math.abs(dx)*.6);
    const top=target.body.position.y-target.radius-p.radius;
    const rest=top>p.radius?top-2:target.body.position.y+target.radius+p.radius+2;
    const aim=Math.max(p.radius,rest-arc+bob*.22);
    vx=Math.max(-2.7,Math.min(2.7,dx*.055));
    vy=Math.max(-3.6,Math.min(3,(aim-y)*.068));
  }
  // Steer gradually between wing beats, cancelling one simulation step of gravity.
  Body.setVelocity(b,{x:b.velocity.x*.87+.13*vx,y:b.velocity.y*.81+.19*(vy*(1-exit)-6*exit)-.28});
  Body.setAngularVelocity(b,0);
  const bank=vx*.12+(slow?0:.07*Math.sin(t*5+phase));
  Body.setAngle(b,b.angle*.87+bank*.13);
}
function stepLab(now){
  advanceAngerWaves(now);
  if(bouquetGroups.some(hasLab))gatherBouquets();
  const list=[...pieces.values()];
  const free=p=>pieces.has(p.body.id)&&!p.reaction&&!p.body.isStatic;
  const galaxy=galaxyActive();
  const pool=reactions.water.mainPool;
  updateLabParticles(pool,now);
  if(hasLab(3)){
    updateSurfaceWhales(pool,now);
    if(hydro.cleanups)hydro.cleanups=hydro.cleanups.filter(item=>now-item.start<1300);
  }
  if(hasLab(1)) gardenGestures(now);
  const near=(p,types,limit)=>list.find(q=>q!==p&&types.includes(labSymbol(q.kind))&&pieces.has(q.body.id)&&
    Matter.Vector.magnitude(Matter.Vector.sub(q.body.position,p.body.position))<limit);
  for(const p of list){
    const {body,kind:k,radius:r}=p;
    if(isFlutterKind(k)){
      p.born??=now;
      if(now-p.born>=butterflyLifetime || body.position.y < -r){
        hydro.ice?.trapped.delete(body.id);
        world.remove(p);
        continue;
      }
      // A held butterfly can collect or deliver pollen without steering the drag.
      if(body===drag?.body)butterflyVisit(p,list,now);
    }
    if(k==='🕳'){
      if(!p.hole)pinHole(p);
      stepHole(p,list,now);
      continue;
    }
    if(p.puff && (!body.isStatic||body===drag?.body))stepPuffer(p,now,pool);
    if(!free(p)||p.sleepRemaining||p.reaction?.rule.effect==="sleep"){p.orbit=null;p.altitude=undefined;continue}
    if(p.sharkPass){
      if(!hydro.ice?.solid)advanceSharkPass(p,pool,now);
      continue;
    }
    const {x,y}=body.position;
    const age=now-(p.born??=now);
    const phase=body.id+now*.003;
    const move=(vx,vy)=>Body.setVelocity(body,{x:vx,y:vy});
    if(k==='🫧' && hasStandingWater() && !hydro.ice?.solid && !p.lift){
      const surface=waterline(pool,x,now);
      if(y+r>=surface-3){
        const target=Math.max(r+1,Math.min(height-r-1,surface-r*.12+2*Math.sin(phase)));
        const depth=y-target;
        if(depth<r*.65)p.surfaceSince??=now;
        const rising=foodEase(depth,0,r*2);
        const speed=Math.max(-2.3,Math.min(2.3,depth*.09));
        move((.16+.48*rising)*Math.sin(phase*1.6),-speed-.28);
        Body.setAngularVelocity(body,.012*rising*Math.sin(phase));
      }
      continue;
    }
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
    if(isFlutterKind(k)){
      if(!p.vortex)flyButterfly(p,now,butterflyVisit(p,list,now));
      continue;
    }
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
    if(reactionKind(k)==='loved' && age>1300 && !p.emotionBurst){
      p.emotionBurst=true;p.popElapsed=0;
      for(let i=-2;i<=2 && roomForDrop();i++){
        const heart=world.spawn(x,y,'❤');
        if(heart)Body.setVelocity(heart.body,{x:i*4,y:-9+Math.abs(i)});
      }
    }
    if(k==='💥' && age>2200 && p.exploded){world.remove(p);continue}
    if(k==='🐳' && y+r>=pool.surface(x) && startSurfaceWhale(now,p)){
      world.remove(p);
      continue;
    }
    labWaterMotion(p,now,pool);
    if(hasLab(1)) gardenStep(p);
    if(k==='🌻'){
      const sun=near(p,'☀',width);
      if(sun){
        const angle=Math.atan2(sun.body.position.x-x,y-sun.body.position.y);
        const delta=angle-body.angle;
        Body.setAngle(body,body.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*.1);
        Body.setAngularVelocity(body,0);
      }
    }
    if(hasLab(2)&&reactionKind(k)==='caterpillar')crawlToLeaf(p,list,now);
    if(k==='🐝'){
      const target=near(p,'🌷🌻',width);
      if(target){
        const d=Matter.Vector.sub(target.body.position,body.position);
        move(Math.sign(d.x)*Math.min(3,Math.abs(d.x)*.13),Math.max(-4,Math.min(4,d.y*.09))-.28);
      }else move(1.7*Math.sin(phase),Math.cos(phase)-.28);
    }
    if('🍁🍂🍃'.includes(k)&&!p.wet&&y<height-r-4)move(1.3*Math.sin(phase),1.1);
  }
}
const labSinkers=new Set([...'🐚🪸💩🪨🌳🌲🌴🌵🪾🪴🌿🍄💧']);
function labFloats(kind){
  return !isSmallFish(kind) && kind!=='🐡' && kind!=='🦈' && kind!=='🫧' && !labSinkers.has(labSymbol(kind)??kind);
}
function drawSeaEffects(now,sy){
  for(const c of hydro.cleanups??[]){
    const t=now-c.start, rise=foodEase(t,60,1070), pop=foodEase(t,1040,1300);
    const surface=hasStandingWater()?reactions.water.mainPool.surface(c.x):-32;
    const y=c.y+(Math.min(c.y-35,surface-10)-c.y)*rise;
    const r=20+10*foodEase(t,0,220)+13*pop;
    ctx.save();
    ctx.translate(c.x+Math.sin(rise*7)*12,y);
    ctx.scale(1,sy);
    ctx.globalAlpha*=1-pop;
    ctx.fillStyle='#ecfcff88';ctx.strokeStyle='#60c6ed';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.lineCap='round';ctx.strokeStyle='#fff';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(0,0,r-5,3.6,4.4);ctx.stroke();
    stamp('💩',17*(1-pop));
    ctx.restore();
  }
}
function startSharkPass(shark){
  const others=[...pieces.values()];
  const other=others.find(p=>p.sharkPass);
  const fish=others.find(p=>isSmallFish(p.kind));
  // Enter from the far bank so there is room to approach before the bite.
  const dir=other ? -other.direction : fish ? (fish.body.position.x<width/2?-1:1) : (Math.random()<.5?-1:1);
  const lane=dir>0 ? .38 : .66;
  const x=dir>0?-shark.radius-3:width+shark.radius+3;
  const surface=reactions.water.mainPool.surface(x);
  shark.sharkPass={elapsed:0,lane,fed:false};
  shark.direction=dir;
  shark.body.collisionFilter.mask=0;
  Body.setPosition(shark.body,{x,y:Math.min(height-shark.radius,surface+(height-surface)*lane)});
}
function sharkPrey(shark,pool,now){
  if(!hasStandingWater())return null;
  let nearest=null,range=Infinity;
  const {x,y}=shark.body.position;
  for(const fish of pieces.values()){
    if(!isSmallFish(fish.kind) || fish.meal || fish.reaction || fish.vortex || fish.lift ||
       fish.body.isStatic || fish.hookedUntil>now || fish.freeFallUntil>now)continue;
    const pos=fish.body.position;
    if(pos.y+fish.radius*.5<pool.surface(pos.x) || (pos.x-x)*shark.direction<0)continue;
    const distance=Math.hypot(pos.x-x,pos.y-y);
    if(distance<range){nearest=fish;range=distance}
  }
  return nearest;
}
function advanceSharkPass(shark,pool,now){
  const {body,radius:r,direction:dir,sharkPass:pass}=shark;
  const {x,y}=body.position;
  pass.elapsed+=step;
  const surface=pool.surface(x);
  const depth=height-surface;
  const cruise=surface+depth*pass.lane+Math.min(10,depth*.035)*Math.sin(pass.elapsed*.0016);
  const ready=pass.elapsed>=1150;
  const prey=ready && !pass.fed &&  pass.elapsed<6200 && sharkPrey(shark,pool,now);
  let speed=shark.meal?65:!ready?125:prey?285:215;
  if(prey){
    const pos=prey.body.position;
    const gap=(pos.x-x)*dir;
    if(Math.hypot(gap,pos.y-y)<r+prey.radius+4 && y+r*.5>=surface){
      pass.fed=true;
      feedFish(shark,prey,sceneRecipe(shark.kind,prey.kind));
      speed=65;
    }else if(gap<r+prey.radius+16){
      speed=55;
    }
  }
  const target=Math.min(height-r,Math.max(surface+r*.46,prey?prey.body.position.y:cruise));
  const maxRise=prey?3.8:1.45;
  const dy=Math.max(-maxRise,Math.min(maxRise,(target-y)*(prey ? .105 : .052)));
  const nextX=x+dir*speed*step/1000;
  Body.setPosition(body,{x:nextX,y:y+dy});
  Body.setVelocity(body,{x:0,y:-.28});
  Body.setAngularVelocity(body,0);
  const tilt=-dy*.095+.014*Math.sin(pass.elapsed*.004);
  Body.setAngle(body,body.angle+(tilt-body.angle)*.17);
  if(dir>0 ? nextX>width+r+3 : nextX<-r-3)world.remove(shark);
}
const whaleVisitTime=5800;
const oceanLimits=new Map([['🦈',2],['🐳',1]]);
function oceanAtLimit(kind,converting=null){
  const limit=oceanLimits.get(kind);
  if(!limit)return false;
  let count=kind==='🐳' && hydro?.whales?.length ? 1 : 0;
  for(const p of pieces.values())if(p.kind===kind && p!==converting)count++;
  for(const entry of reactions.pendingDrops||[])if(entry.kind===kind)count++;
  // A visitor carried by the UFO still needs a slot when it returns.
  const flight=antenna?.flight;
  if(flight){
    const waiting=flight.products?.slice(flight.released)??flight.cargo;
    for(const item of waiting)if(item.kind===kind)count++;
  }
  return count>=limit;
}
function refreshOceanSlot(kind){
  if(oceanLimits.has(kind))refreshSlots[slots.indexOf(kind)]?.();
}
function startSurfaceWhale(now,converting=null){
  if(!hasStandingWater() || hydro.ice?.solid || oceanAtLimit('🐳',converting))return false;
  hydro.whales=[{start:now,dir:Math.random()<.5?1:-1,jets:0}];
  refreshOceanSlot('🐳');
  return true;
}
function surfaceWhalePose(whale,pool,now){
  const u=(now-whale.start)/whaleVisitTime;
  const progress=u+.085*Math.sin(u*Math.PI*2);
  const r=103;
  const x=(whale.dir>0?progress:1-progress)*(width+2*r)-r;
  const rise=foodEase(u,.26,.44)-foodEase(u,.58,.78);
  const y=Math.min(height-r*.63,pool.surface(x)+r*.2)-rise*r*.35+4*Math.sin(u*18);
  return {x,y,r,rise};
}
function updateSurfaceWhales(pool,now){
  if(!hydro.whales?.length)return;
  hydro.whales=hydro.whales.filter(w=>now-w.start<whaleVisitTime && hasStandingWater());
  if(!hydro.whales.length)refreshOceanSlot('🐳');
  for(const w of hydro.whales){
    if(hydro.ice?.solid || w.jets>=5 || now-w.start<2450+w.jets*105)continue;
    const {x,y,r}=surfaceWhalePose(w,pool,now);
    const nozzle=x+w.dir*r*.55,top=y-r*.75;
    const splash=pool.take(nozzle,Math.min(64,pool.volume*.015));
    const speed=Math.min(.56,Math.sqrt(.0038*Math.max(0,top-7)));
    for(let i=-4;i<=4;i++){
      reactions.water.launch(pool,nozzle,top,splash/9,i*.052+(Math.random()-.5)*.03,
        -speed*(1-Math.abs(i)*.07));
    }
    if(!w.jets)hydro.impacts.push({x:nozzle,time:now,strength:9});
    w.jets++;
  }
}
function drawSurfaceWhales(scaleY){
  if(!hydro?.whales?.length || hydro.ice?.solid)return;
  for(const w of hydro.whales){
    const {x,y,r,rise}=surfaceWhalePose(w,reactions.water.mainPool,physics.timing.timestamp);
    ctx.save();ctx.translate(x,y);ctx.scale(-w.dir,scaleY);
    ctx.rotate(.035*rise);
    stamp('🐳',r);
    ctx.restore();
  }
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
      hydro.target=Math.min(hydro.capacity,hydro.target+690);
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
  if(reactionKind(k)==='crying' && !(p.tear>now)){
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
  if((!isSmallFish(k) && k!=='🐡') || hydro.ice?.solid || y<surface || depth<2*r)return;
  if(p.direction && !reducedMotion.matches && !(p.breathe>now) && hydro.spray.length<90){
    p.breathe=now+640+Math.random()*970;
    const x0=x+p.direction*.65*r;
    hydro.spray.push({x0,x:x0,y0:y,y,start:now,speed:85+Math.random()*55});
  }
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
      ctx.save();ctx.strokeStyle='#5cb7e6aa';ctx.lineWidth=1.3;
      ctx.beginPath();ctx.arc(d.x,d.y,1.8+(now-d.start)*.001,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
  }
  for(const p of pieces.values()){
    const {x,y}=p.body.position;
    ctx.save();
    if(hasLab(0)) paintGravity(p,now);
    if(hasLab(1)||hasLab(2)) paintGarden(p,now);
    if(p.load){
      const q=p.load.body.position;
      ctx.strokeStyle='#bb977d';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(q.x,q.y);ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBreadBite(piece,t,scaleY){
  const {radius:r,body,kind,reaction:{rule,foodRadius,offset}}=piece;
  const pull=foodEase(t,0,.48),first=foodEase(t,.34,.49),last=foodEase(t,.53,.69);
  const reveal=foodEase(t,.55,.76);
  const pulse=(a,b)=>reducedMotion.matches?0:Math.sin(Math.PI*foodEase(t,a,b));
  const size=r*(1-.08*pulse(.29,.5)-.06*pulse(.5,.67)+.16*pulse(.66,1));
  ctx.rotate(body.angle);
  stamp(kind,size,size,1-reveal);
  stamp(rule.result,size,size,reveal);
  // Work in the rotated face's coordinates so the food reaches the mouth even upside down.
  const from=Matter.Vector.rotate({x:offset.x,y:offset.y/scaleY},-body.angle);
  const mouth=size*.38;
  if(last<1){
    ctx.save();
    ctx.translate(from.x*(1-pull),from.y*(1-pull)+mouth*pull-r*.4*pulse(0,.48));
    ctx.rotate(-body.angle*(1-pull)+.2*pulse(.08,.54));
    stamp(rule.ingredient,foodRadius*(1-.27*pull-.29*first-.44*last));
    ctx.restore();
  }
  if(reducedMotion.matches)return;
  for(const start of [.39,.58]){
    const u=foodEase(t,start,start+.32);
    if(!u||u===1)continue;
    for(let i=0;i<6;i++){
      const side=i%2?1:-1;
      const x=side*r*(.18+u*(.75+.12*i));
      const y=mouth+r*(u*u*1.65-u*(.95+.42*(i%3)));
      weatherDot(x,y,2.5*(1-u),i%3?'#d98a39':'#ffe59c');
    }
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
function drawAppleMeal(piece,t,scaleY){
  const {body,kind,radius:r,crawlRight,reaction:{offset,foodRadius}}=piece;
  const side=crawlRight?1:-1, approach=foodEase(t,0,.23);
  const chew=Math.max(0,t-.18)/.82*4;
  const bite=Math.floor(chew)+foodEase(chew%1,.26,.76);
  const size=foodRadius*Math.max(0,1-bite*.25);
  const bob=reducedMotion.matches?0:Math.sin(Math.PI*(chew%1))**2;
  const turn=body.angle*(1-approach);
  ctx.save();
  ctx.translate(offset.x*(1-approach)+side*(r*.68+size*.8)*approach,
    offset.y*(1-approach)/scaleY-r*.34*approach);
  ctx.rotate(-side*.13*bob);
  if(size>.1)stamp('🍎',size);
  ctx.restore();
  ctx.save();
  ctx.translate(side*3*bob,-1.5*bob);
  ctx.rotate(turn+side*.085*bob);
  if(crawlRight)ctx.scale(-1,1);
  const red=piece.appleFed?1:foodEase(t,.35,1);
  ctx.filter='hue-rotate('+56*red+'deg) saturate('+(1+.2*red)+')';
  stamp(kind,r);
  ctx.restore();
}
// Fold the wings around a fixed central strip of the original Twemoji artwork.
function drawButterfly(r,age,kind){
  if(reducedMotion.matches){stamp(kind,r);return}
  const beat=age*.022+.46*Math.sin(age*.004);
  const bow=kind==='🎀';
  const span=1-(bow?.25:.56)*((1-Math.cos(beat))*.5)**1.35;
  const hinge=(bow?.18:.095)*r;
  for(const side of [-1,1]){
    ctx.save();
    ctx.translate(side*hinge,0);ctx.scale(span,1);ctx.translate(-side*hinge,0);
    ctx.beginPath();ctx.rect(side<0?-r:hinge,-r,r-hinge,2*r);ctx.clip();
    stamp(kind,r);
    ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(-hinge-.4,-r,2*hinge+.8,2*r);ctx.clip();
  stamp(kind,r);ctx.restore();
}
function drawMetamorphosis(piece,t,scaleY){
  const {body,radius:r,reaction}=piece;
  const {offset,foodRadius,rule,wormAngle,faceRight}=reaction;
  const hide=foodEase(t,0,.32), open=foodEase(t,.74,1);
  // Draw the caterpillar first so it slips underneath the leaf.
  if(hide<1){
    ctx.save();
    ctx.translate(offset.x*(1-hide),offset.y*(1-hide)/scaleY);
    ctx.rotate(wormAngle*(1-hide));
    if(faceRight)ctx.scale(-1,1);
    if(rule.result==='🎀')ctx.filter=appleTint;
    const size=foodRadius*(1-.52*hide);
    stamp(rule.ingredient,size,size,1-foodEase(t,.18,.32));
    ctx.restore();
  }
  const shakeAt=start=>{
    const u=foodEase(t,start,start+.155);
    return Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u);
  };
  const shake=reducedMotion.matches?0:shakeAt(.36)+shakeAt(.55);
  const leafSize=r*(1+.28*hide)*(1-.6*open);
  ctx.save();
  ctx.translate(shake*r*.2,0);
  ctx.rotate(body.angle+.24*shake);
  stamp('🍃',leafSize,leafSize,1-open);
  ctx.restore();
  if(open>0){
    ctx.save();
    ctx.globalAlpha*=foodEase(t,.74,.9);
    drawButterfly(r*(open+.17*Math.sin(open*Math.PI)),(t-1)*rule.duration,rule.result);
    ctx.restore();
  }
}
function drawBouquet(piece,t,scaleY){
  const pull=foodEase(t,0,.66),wrap=foodEase(t,.53,.88);
  const lift=reducedMotion.matches?0:14*Math.sin(Math.PI*t);
  ctx.translate(0,-lift);
  for(const [i,flower] of piece.reaction.flowers.entries()){
    const side=i-1;
    ctx.save();
    ctx.translate(flower.dx*(1-pull)+side*13*pull,flower.dy*(1-pull)/scaleY+Math.abs(side)*4*pull);
    ctx.rotate(flower.angle*(1-pull)+side*.48*pull);
    const r=flower.radius*(1-.43*pull);
    stamp(flower.kind,r,r,1-wrap);
    ctx.restore();
  }
  const r=bouquetRadius*(.67+.33*wrap+.16*Math.sin(Math.PI*wrap));
  stamp('💐',r,r,wrap);
}
function drawFlowerGift(piece,t,scaleY){
  const {radius:r,body,kind,reaction:{rule,offset,foodRadius}}=piece;
  const offer=foodEase(t,0,.58),joy=foodEase(t,.38,.73);
  const pulse=Math.sin(Math.PI*joy);
  ctx.save();
  ctx.rotate(body.angle*(1-joy));
  const size=r*(1+.15*pulse);
  stamp(kind,size,size,1-joy);
  stamp(rule.result,size,size,joy);
  ctx.restore();
  const fade=foodEase(t,.43,.82),side=offset.x<0?-1:1;
  ctx.save();
  ctx.translate(offset.x*(1-offer)+side*r*.65*offer,offset.y*(1-offer)/scaleY+r*.35*offer-12*Math.sin(Math.PI*offer));
  ctx.rotate(side*.32*offer);
  const bunch=foodRadius*(1-.68*fade);
  stamp('💐',bunch,bunch,1-fade);
  ctx.restore();
  if(!reducedMotion.matches)for(const side of [-1,1]){
    const u=foodEase(t,side<0?.44:.53,1);
    ctx.save();
    ctx.translate(side*r*(.75+.44*u),-r*(.5+1.08*u));
    ctx.rotate(side*u*.4);
    stamp('❤',r*.29,r*.29,Math.sin(Math.PI*u));
    ctx.restore();
  }
}
// Clip the three circles from Twemoji's 36-unit viewBox. The same body stays
// selectable throughout the merge and still counts as exactly one ingredient.
const bubbleCircles=[[0,11,6],[11,0,7],[-7.5,-6.5,10.5]];
function drawSurfaceBubble(radius,since){
  const t=reducedMotion.matches?1:foodEase(physics.timing.timestamp-since,0,390);
  for(const [dx,dy,r] of bubbleCircles){
    const size=radius*(r/18*(1-t)+(r===10.5 ? .93*t+.07*Math.sin(t*Math.PI) : 0));
    if(size<.1)continue;
    ctx.save();
    ctx.translate(dx*radius/18*(1-t),dy*radius/18*(1-t));
    ctx.beginPath();
    ctx.arc(0,0,size,0,Math.PI*2);
    ctx.clip();
    const unit=size/r;
    ctx.translate(-dx*unit,-dy*unit);
    stamp('🫧',18*unit);
    ctx.restore();
  }
}
function drawLabFusion(piece,t,scaleY=1){
  const {body,radius,reaction}=piece;
  const {rule,offset,foodRadius}=reaction;
  if(rule===bouquetRule)return drawBouquet(piece,t,scaleY);
  if(rule.ingredient==='💐')return drawFlowerGift(piece,t,scaleY);
  if(isFlutterKind(rule.result))return drawMetamorphosis(piece,t,scaleY);
  if(rule.group===emotionGroup){
    const pull=foodEase(t,0,.6), reveal=foodEase(t,.35,.73);
    ctx.save();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)/scaleY);
    const r=foodRadius*(1-.4*pull);
    stamp(rule.ingredient,r,r,1-reveal);
    ctx.restore();
    ctx.rotate(body.angle);
    const bounce=reducedMotion.matches?0:.06*Math.sin(Math.PI*foodEase(t,.55,1));
    const size=radius*(1+bounce);
    stamp(piece.kind,size,size,1-reveal);
    stamp(rule.result,size,size,reveal);
    return;
  }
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
  if(reaction.surfaceSince!==undefined){
    ctx.globalAlpha*=1-reveal;
    drawSurfaceBubble(foodRadius*(1-.65*pull),reaction.surfaceSince);
  }else if(!reaction.fromRain)stamp(rule.ingredient,foodRadius*(1-.65*pull),foodRadius*(1-.65*pull),1-reveal);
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
// Both direct contact and a close pass can put these bodies into orbit.
function isOrbitalPair(center,kind){
  if(center==='☀'||center==='sun')return kind==='🌏'||kind==='🪐';
  if(center==='🪐')return kind==='🛰';
  return center==='🌏' && (kind==='🌙'||kind==='moon'||kind==='🛰');
}
function orbitDistance(c,p){
  if(c.kind==='🌏' && p.kind==='🛰') return 58;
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
    if(isOrbitalPair(p.kind,q.kind)){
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
      const specific=isOrbitalPair(c.kind,k);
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

// Keep the shower on the simulation clock and out of the physics world.
function startBlossomRain(a,b){
  const start=physics.timing.timestamp;
  const x=(a.body.position.x+b.body.position.x)/2;
  const y=(a.body.position.y+b.body.position.y)/2;
  const still=reducedMotion.matches;
  const showers=reactions.blossomRain??=[];
  const sources=[a,b].map(p=>({...p.body.position,angle:p.body.angle,kind:p.kind,r:p.radius}));
  // Nearby contacts each have a local bloom, but share the falling curtain.
  const fresh=!showers.some(s=>s.fall.length && start-s.start<2200);
  const burst=Array.from({length:still?0:12},(_,i)=>({
    angle:(i+Math.random()*.6)*Math.PI/6,
    reach:54+Math.random()*100, r:5+Math.random()*6, whole:i%3===0
  }));
  const count=still?16:88;
  const fall=Array.from({length:fresh?count:0},(_,i)=>{
    const z=Math.random(), whole=i%4===0;
    return {whole,r:(whole?10:4)+z*(whole?11:6),
      x:(i+Math.random())/count*(width+140)-70,
      delay:still?0:Math.random()*2300, life:still?1700:5200-z*1700,
      phase:Math.random()*Math.PI*2, spin:(Math.random()-.5)*5,
      drift:60+Math.random()*100, opacity:.29+z*.38};
  });
  showers.push({start,x,y,sources,burst,fall,still});
}
function drawBlossom(x,y,r,angle,opacity,whole,scaleY){
  if(opacity<=0 || x<-r || x>width+r)return;
  ctx.save();
  ctx.translate(x,y);ctx.scale(1,scaleY);ctx.rotate(angle);
  if(whole)stamp('🌸',r,r,opacity);
  else{
    // Isolate the notched top petal of the original Twemoji blossom.
    ctx.scale(r/7,r/7);
    ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(6,-7);ctx.lineTo(6,1);
    ctx.quadraticCurveTo(5,5,0,7);ctx.quadraticCurveTo(-5,5,-6,1);
    ctx.closePath();ctx.clip();
    ctx.translate(0,11);stamp('🌸',18,18,opacity);
  }
  ctx.restore();
}
function drawBlossomRain(now,scaleY){
  const showers=reactions.blossomRain;
  if(!showers?.length)return;
  for(const s of showers){
    const age=now-s.start;
    const pull=foodEase(age,0,230);
    if(pull<1)for(const p of s.sources){
      ctx.save();
      ctx.translate(p.x+(s.x-p.x)*pull,p.y+(s.y-p.y)*pull);
      ctx.scale(1,scaleY);ctx.rotate(p.angle);
      const r=p.r*(1-.55*pull);
      stamp(p.kind,r,r,1-pull);ctx.restore();
    }
    if(age<1150)for(const p of s.burst){
      const t=age/1150, reach=p.reach*(1-(1-t)**3);
      drawBlossom(s.x+reach*Math.cos(p.angle),s.y+reach*Math.sin(p.angle)-115*t+92*t*t,
        p.r,p.angle+2*t,.7*foodEase(t,0,.13)*(1-foodEase(t,.36,1)),p.whole,scaleY);
    }
    for(const p of s.fall){
      const t=(age-p.delay)/p.life;
      if(t<0||t>1)continue;
      const phase=p.phase+11*t;
      const wind=p.drift*t+34*Math.sin(age*.0014)+22*Math.sin(phase);
      const x=s.still?Math.min(width-15,Math.max(15,p.x)):p.x+wind;
      const y=s.still?height*(.5+.4*Math.cos(p.phase)):-22+(height+44)*t+9*Math.sin(phase*1.5);
      const angle=s.still?p.phase:p.phase+p.spin*t+.55*Math.sin(phase);
      const alpha=p.opacity*foodEase(t,0,.12)*(1-foodEase(t,.74,1));
      drawBlossom(x,y,p.r,angle,alpha,p.whole,scaleY);
    }
  }
  reactions.blossomRain=showers.filter(s=>now-s.start<1150 || s.fall.some(p=>now-s.start<p.delay+p.life));
}
// A connected trio also covers a row of flowers resting on the floor.
function gatherBouquets(){
  if(pieces.size<3)return;
  const flowers=[];
  for(const p of pieces.values()){
    if(!bouquetFlowers.has(p.kind)||p.reaction||p.cooldown||p.lift||p.vortex||p.orbit||
      hydro?.ice?.trapped.has(p.body.id)||(p.body.isStatic&&p.body!==drag?.body)||
      (p.body===drag?.body&&!preview.hidden))continue;
    flowers.push(p);
  }
  if(flowers.length<3)return;
  const free=p=>!p.reaction&&pieces.has(p.body.id);
  for(const center of flowers){
    if(!free(center))continue;
    const {x,y}=center.body.position;
    const gap=p=>Math.hypot(p.body.position.x-x,p.body.position.y-y)-center.radius-p.radius;
    const near=flowers.filter(p=>p!==center&&free(p)&&gap(p)<=13);
    if(near.length<2)continue;
    near.sort((a,b)=>gap(a)-gap(b));
    const trio=[center,near[0],near[1]];
    if(trio.some(p=>p.body===drag?.body))releaseDrag();
    const parts=trio.map(p=>({kind:p.kind,dx:p.body.position.x-x,dy:p.body.position.y-y,
      radius:p.radius,angle:p.body.angle})).sort((a,b)=>a.dx-b.dx);
    center.reaction={rule:bouquetRule,elapsed:0,flowers:parts};
    Body.setAngularVelocity(center.body,0);
    Body.setVelocity(center.body,{x:0,y:0});
    world.remove(near[0]);
    world.remove(near[1]);
  }
}
const gardenFlowers=new Set(bouquetFlowers);
function tapGarden(p){
  if(gardenFlowers.has(p.kind)){
    p.closed=!p.closed;p.popElapsed=0;p.pollen=physics.timing.timestamp;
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
function gardenStep(p){
  const {body,kind:k,radius:r}=p;
  const {y}=body.position;
  if(['🌳','🌻','🌱','🌷','🌹','seedling','tulip'].includes(k)&&y>height-r-6){
    p.rooted=true;
    if(k!=='🌻'){
      Body.setAngularVelocity(body,0);
      Body.setAngle(body,0);
    }
  }
}
function paintGarden(p,now){
  if(p.pollenTrail && !reducedMotion.matches){
    for(const mote of p.pollenTrail){
      const u=(now-mote.time)/640;
      if(u>=1)continue;
      const phase=mote.time*.045;
      const x=mote.x+(6+u*12)*Math.sin(phase);
      const y=mote.y+12+u*26+5*Math.cos(phase);
      weatherDot(x,y,3.3*(1-u),'#ffcf52');
      weatherDot(x+7,y-4,2.2*(1-u),'#ffe99e');
    }
  }
  const age=now-p.pollen;
  if(age<720){
    const {x,y}=p.body.position;
    for(let i=0;i<12;i++){
      const a=i*2.4,d=age*.09;
      weatherDot(x+Math.cos(a)*d,y+Math.sin(a)*d-age*.045,3*(1-age/720),'#ffbf45');
    }
  }
}

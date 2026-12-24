'use strict';
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { artwork, baseKinds } = modules['emoji/catalog'];
const { ReactionEngine } = modules['reactions/ReactionEngine'];
const { findRecipe, squareMealLimit, isFullChick } = modules['reactions/ReactionRules'];
let reactions = new ReactionEngine();
let physics;
let pieces = new Map();
const art = {};
artwork.zzz=['睡眠','1f4a4'];
artwork.thrust=['火箭蜗牛','mounted-snail'];
for (const symbol of labSymbols) {
  artwork[symbol]=[symbol,[...symbol].map(c=>c.codePointAt(0).toString(16)).join('-')];
}
// Match every spelling of a Twemoji asset, including outcomes absent from the tray.
// Only lookups use these keys. The original piece keeps its identity and state.
const aliases=new Map(), symbolsByKind=new Map();
{
  const primary=new Map();
  for(const [kind,[,file]] of Object.entries(artwork)){
    if(!primary.has(file))primary.set(file,kind);
    const key=primary.get(file);
    if(key!==kind)aliases.set(kind,key);
    if(labSymbols.has(kind))symbolsByKind.set(key,kind);
  }
}
function reactionKind(kind){return aliases.get(kind)??kind}
function labSymbol(kind){return symbolsByKind.get(reactionKind(kind))}
function loadArt(key, file) {
  const image = new Image();
  image.src = 'twemoji/' + file + '.svg';
  art[key] = image;
}
for (const [kind, [, file]] of Object.entries(artwork)) loadArt(kind, file);
art.squareChick = new Image();
art.squareChick.src = 'chick-square.svg';
art.ufoBody = new Image();
art.ufoBody.src = 'ufo-body.svg';
loadArt('sleep', 'sleeping-chick');
loadArt('fullMoon','1f315');
loadArt('wing', '1fabd');
loadArt('shell', 'chick-shell');
let regular = false;
const {width,height} = modules['core/config'].arena;
function createArena() {
  const engine = Engine.create();
  for (const [x,y,w,h] of [[width/2,height+30,width+120,60],[width/2,-30,width+120,60],[-30,height/2,60,height+120],[width+30,height/2,60,height+120]]) {
    Composite.add(engine.world, Bodies.rectangle(x,y,w,h,{isStatic:true}));
  }
  Events.on(engine,'collisionStart collisionActive',collide);
  Events.on(engine,'collisionEnd',({pairs}) => {
    for (const pair of pairs) delete pair.skipDropReaction;
  });
  return engine;
}
physics = createArena();
const pieceLimit=55;
// The UFO temporarily removes its cargo from Matter. Reserve the seats so
// button presses cannot steal them, even in the middle of a beam animation.
function roomForDrop(){
  const flight=antenna?.flight;
  const away=flight?.products ? flight.products.length-flight.released : flight?.cargo.length??0;
  return pieces.size+away+(reactions.pendingDrops?.length||0)<pieceLimit;
}
function fullFeedback(button){
  status.textContent='容器已满，合成或丢弃表情即可腾出空间';
  const pulse=(target,frames)=>{
    target?.getAnimations?.().find(a=>a.id==='capacity')?.cancel();
    target?.animate?.(frames,{id:'capacity',duration:380,easing:'ease-out'});
  };
  if(button && !reducedMotion.matches)pulse(button,[{scale:'1'},{scale:'.83'},{scale:'1.06'},{scale:'1'}]);
  pulse(playChamber,[{borderColor:'#ded9cd'},{borderColor:'#cb8941',boxShadow:'0 0 0 3px #e3ac5a80'},{borderColor:'#ded9cd'}]);
  pulse(bin,[{backgroundColor:'#f9f6ee'},{backgroundColor:'#f4d59c'},{backgroundColor:'#f9f6ee'}]);
}
// Completed reactions have priority over new drops. Store overflow on the
// session, so clearing the scene also discards its outstanding results.
function deliverProduct(kind,release){
  if(pieces.size<pieceLimit && !reactions.pendingDrops?.length)release();
  else (reactions.pendingDrops??=[]).push({kind,release});
}
function releasePendingDrops(){
  const queue=reactions.pendingDrops;
  while(queue?.length && pieces.size<pieceLimit)queue.shift().release();
}
function foodProducts(piece,resultKind){
  if(piece.kind==='pumpkin' || resultKind==='popcorn')return [resultKind,resultKind];
  const base=modules['core/config'].arena.radius;
  const roundStages=Math.ceil((height/2-base)/(1.5*base));
  const stage=piece.isSquare ? roundStages+1+(piece.extraMeals||0) :
    Math.max(0,Math.round(((piece.radius??base)-base)/(1.5*base)));
  const chilies=resultKind==='roasted' ? piece.redWorms||0 : 0;
  const count=1+stage+chilies;
  // Interleave peppers without replacing any roast portions.
  return Array.from({length:count},(_,i)=>
    Math.floor((i+1)*chilies/count)>Math.floor(i*chilies/count)?'chili':resultKind);
}
const world = {
  burstFood(piece,resultKind) {
    const {radius, body} = piece;
    const pumpkin = piece.kind==='pumpkin';
    const products=foodProducts(piece,resultKind);
    const count=products.length;
    const ring = count===1 ? 0 : 22/Math.sin(Math.PI/count);
    const margin = ring+23;
    const cx = Math.max(margin,Math.min(width-margin,body.position.x));
    const cy = Math.max(margin,Math.min(height-margin,body.position.y));
    (reactions.foodBursts ??= []).push({x:cx,y:cy,radius,start:physics.timing.timestamp});
    world.remove(piece);
    const phase = (pumpkin ? 0 : -Math.PI/2) + (Math.random()-.5)*.45;
    for (let i=0;i<count;i++) {
      const angle = phase+i*2*Math.PI/count;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const kind=products[i];
      deliverProduct(kind,()=>{
        const product=world.spawn(cx+dx*ring,cy+dy*ring,kind);
        if(!product)return;
        markMixResult(product);
        const speed=8+count*.35+Math.random()*2;
        Body.setVelocity(product.body,{x:dx*speed,y:dy*speed-(pumpkin?6:2)});
        if(pumpkin){
          product.cooldown=350;
          product.heading=Math.sign(dx);
        }
        Body.setAngularVelocity(product.body,(Math.random()-.5)*.36);
        product.popElapsed=0;
      });
    }
    return products.filter(kind=>kind==='chili').length;
  },
  squareChick(piece) {
    if (drag?.body === piece.body) releaseDrag();
    pieces.delete(piece.body.id);
    Composite.remove(physics.world,piece.body);
    // Keep the full silhouette selectable without expelling the other inhabitants.
    const rect = canvas.getBoundingClientRect();
    const squareWidth = Math.min(width,width * rect.height / rect.width);
    piece.extraMeals = piece.isSquare ? Math.min(squareMealLimit,piece.extraMeals+1) : 0;
    const bodyWidth = squareWidth + (width-squareWidth)*piece.extraMeals/squareMealLimit;
    const x = Math.max(bodyWidth/2,Math.min(width-bodyWidth/2,piece.body.position.x));
    piece.body = Bodies.rectangle(x,height/2,bodyWidth,height,{isStatic:true,isSensor:true});
    piece.isSquare = true;
    pieces.set(piece.body.id,piece);
    Composite.add(physics.world,piece.body);
  },
  remove(piece) {
    if (drag?.body === piece.body) releaseDrag();
    if (piece.rod) delete piece.rod.bait;
    if (piece.bait) delete piece.bait.rod;
    if (piece === antenna?.dish) {
      antenna.dish = null;
      refreshSlots[slots.indexOf('dish')]?.();
    }
    reactions.water.carried.delete(piece);
    pieces.delete(piece.body.id);
    Composite.remove(physics.world,piece.body);
    refreshOceanSlot(piece.kind);
  },
  spawn(x,y,kind,radius=22) {
    if(pieces.size>=pieceLimit || oceanAtLimit(kind))return null;
    const face=labSymbol(kind);
    if(hasLab(emotionGroup) && angerStages.includes(face))radius=emotionSizes[face];
    if (kind==='jar') radius=56;
    if (kind==='🦈') radius=Math.max(radius,37);
    if (kind==='rod') radius=Math.max(radius,30);
    const body = Bodies.circle(x,y,radius,{restitution:.52,friction:.08});
    const piece = {body,kind,radius,cooldown:0};
    if (kind==='jar') piece.contents = [];
    if (kind==='🦈') startSharkPass(piece);
    pieces.set(body.id,piece);
    Composite.add(physics.world,body);
    refreshOceanSlot(kind);
    return piece;
  }
};
const status = document.querySelector('output');
const reactionFeed = document.querySelector('.reaction-feed');
function announceReaction(rule, result, inputs=[rule.actor,rule.ingredient]) {
  const note = document.createElement('div');
  note.className = inputs.length===3?'reaction-note trio':'reaction-note';
  for (const kind of [...inputs,result]) {
    const icon = document.createElement('img');
    icon.src = art[kind].src;
    if((rule.effect==='collectPollen'&&note.children.length===2)||(rule.effect==='pollinate'&&!note.children.length))
      icon.className='pollen-icon';
    if((rule.redWorm&&kind===rule.ingredient)||
      (rule.effect==='nibbleApple'&&kind===result&&note.children.length===2)||
      (result==='🎀'&&kind===rule.ingredient))icon.style.filter=appleTint;
    icon.alt = '';
    note.append(icon);
  }
  note.addEventListener('animationend', event => {
    if (event.target === note) note.remove();
  });
  reactionFeed.replaceChildren(note);
}
function isWaterDrop(kind) {
  return reactionKind(kind)==='water';
}
function collide({pairs,name}) {
  for (const pair of pairs) {
    const {bodyA,bodyB} = pair;
    const a = pieces.get(bodyA.id), b = pieces.get(bodyB.id);
    if (!a || !b) {
      const piece = a || b;
      const wall = a ? bodyB : bodyA;
      if (isWaterDrop(piece?.kind) && wall.position.y>height && !piece.body.isStatic) {
        if (!hydro) startWater();
        piece.floorHit = true;
      }
      continue;
    }
    const newest = bodyA.id > bodyB.id ? a : b;
    const guided = drag?.body === bodyA || drag?.body === bodyB;
    if (a.kind==='jar' || b.kind==='jar') {
      const jar = a.kind==='jar' ? a : b;
      const weather = jar===a ? b : a;
      captureWeather(jar,weather);
      continue;
    }
    // A rod is reusable. Never send its contacts to the two-piece fusion engine.
    if (a.kind==='rod'||b.kind==='rod') {
      const rod=a.kind==='rod'?a:b;
      handleRodContact(rod,rod===a?b:a,physics.timing.timestamp);
      continue;
    }
    const recipe=sceneRecipe(a.kind,b.kind);
    if((a.sleepRemaining || b.sleepRemaining) && (!recipe || recipe.effect==='sleep'))continue;
    if (weatherBlocked(recipe)) continue;
    if (hydro && (a.rod || b.rod)) {
      const worm = a.rod ? a : b;
      const other = worm===a ? b : a;
      if (worm.rod && isSmallFish(other.kind)) {
        if (!hydro.ice?.solid && !other.meal && !other.reaction && other.body!==drag?.body && !(other.hookedUntil>physics.timing.timestamp)) {
          hookFish(worm.rod,other,physics.timing.timestamp);
          if (!(other.meals>=2)) feedFish(other,worm,recipe||wormMeal);
          else world.remove(worm);
        }
        continue;
      }
    }
    // Portals, balloons and springboards still work on unguided drops.
    if (inLab() && labContact(a,b,recipe,name==='collisionStart')) continue;
    if (!guided && recipe?.ingredient!=='💢' && (pair.skipDropReaction || newest.freeFallUntil > physics.timing.timestamp)) {
      // A resting pair stays quiet until separated, even after the initial fall ends.
      pair.skipDropReaction = true;
      continue;
    }
    delete pair.skipDropReaction;
    if (hydro) {
      const rule=recipe;
      if (!rule || a.meal || b.meal) continue;
      if(rule.effect==='hunt')continue;
      if (isFishMeal(rule)) {
        const fish = a.kind===rule.actor ? a : b;
        if (fish.meals>=2) continue;
        feedFish(fish,fish===a ? b : a,rule);
        continue;
      }
    }
    const before = pieces.size;
    const spirit=a.kind==='ghost' ? a : b.kind==='ghost' ? b : null;
    const other=spirit===a ? b : a;
    const previousReaction=other.reaction;
    reactions.contact(a,b,world,seedRecipe(recipe));
    if(recipe?.result==='🐡'){
      const fish=a.kind==='🫧'?b:a, bubble=fish===a?b:a;
      if(fish.reaction)fish.reaction.surfaceSince=bubble.surfaceSince;
    }
    if (spirit && !previousReaction && other.reaction) spirit.idleMs=0;
    if (pieces.size < before && reactions.weather?.scene?.kind==='rain_cloud') {
      const active=a.reaction || b.reaction;
      if (active?.rule.aquatic) reactions.weather.scene.hits.add((a.reaction?a:b).body.id);
    }
    if (pieces.size < before) status.textContent = (a.reaction || b.reaction).rule.name;
  }
}

let slots = [];
const regularSlots = ['chick','caterpillar','fire','corn','hungry','egg','sun','moon'];
const emergeRule = {actor:'hatchingChick',ingredient:'tap',effect:'emerge',
  result:'chick',duration:740,name:'轻点破壳'};
const weatherSlots = ['jar','cloud','water','snowflake','sun','lightning','fire','slightSmile','ghost','seedling','ice'];
const ghostSlots = ['ghost','slightSmile',...modules['emoji/catalog'].sweets,'plainPumpkin','flashlight','moon','sun','cat','heart'];
const ghostRules = [
  {actor:'plainPumpkin',ingredient:'ghost',effect:'possess',duration:850,result:'pumpkin',name:'鬼魂附身南瓜'},
  {actor:'ghost',ingredient:'moon',effect:'haunt',duration:900,result:'ghost',name:'月光分身'},
  {actor:'ghost',ingredient:'sun',effect:'dispel',duration:780,result:'puff',name:'阳光驱散'},
  {actor:'ghost',ingredient:'heart',effect:'bless',duration:950,result:'angel',name:'爱心天使'}
];
function hasStandingWater(){
  return reactions.water.mainPool.volume>width*.5;
}
function seedRecipe(rule,wet=hasStandingWater()){
  return rule?.aquatic && wet && Math.random()<.6 ? {...rule,result:rule.aquatic} : rule;
}
const extraSleepRules=['cat','turtle','ox','cow','horse','zebra','alien','🐝','🦋'].map(actor=>({
  actor,ingredient:'moon',effect:'sleep',duration:760,name:artwork[actor][0]+'入睡'
}));
const sleepers=new Map([findRecipe('chick','moon'),...extraSleepRules].map(rule=>[reactionKind(rule.actor),rule]));
const yellowFaces=modules['reactions/ReactionRules'].yellowFaces;
const snowFaceRules=createSnowFaceRules(new Set([...yellowFaces,...Array.from(labFaces,reactionKind)]));
const bouquetGifts=new Map();
const chiliMeals=new Map();
for(const actor of [...yellowFaces,...labFaces]){
  if(actor!=='overheated' && actor!=='🥵'){
    chiliMeals.set(actor,{actor,ingredient:'chili',result:yellowFaces.has(actor)?'overheated':'🥵',
      effect:'eat',duration:760,name:'吃辣椒热得冒汗'});
  }
  if(actor==='😍')continue;
  bouquetGifts.set(actor,{actor,ingredient:'💐',result:'😍',effect:'fusion',group:1,
    duration:830,name:'收到花束变成爱心眼'});
}
function sceneRecipe(a,b) {
  const left=reactionKind(a), right=reactionKind(b);
  const rule=matchRecipe(left,right);
  // The engine selects the surviving body by its actual kind. Keep the
  // recipe's ingredient key for animation, thawing and other effect checks.
  if(!rule || rule.actor===a || rule.actor===b)return rule;
  return {...rule,actor:reactionKind(rule.actor)===left?a:b};
}
function matchRecipe(a,b) {
  if(a==='overheated'||b==='overheated'){
    const item=a==='overheated'?b:a;
    if(item==='water'||item==='milk')return findRecipe('overheated',item);
  }
  if(a==='chili'||b==='chili')return chiliMeals.get(a==='chili'?b:a);
  if(a==='💐'||b==='💐')return bouquetGifts.get(a==='💐'?b:a);
  if(a==='moon'||b==='moon'){
    const sleep=sleepers.get(a==='moon'?b:a);
    if(sleep)return sleep;
  }
  if(hasTheme('ghost')){
    const rule=ghostRules.find(r=>(r.actor===a && r.ingredient===b) ||
      (r.actor===b && r.ingredient===a));
    if(rule)return rule;
  }
  if(inLab()){
    // Plant rain clouds and ecology animals use the same recipes as their named counterparts.
    const shared=findRecipe(a,b);
    if(shared?.effect==='rainbow'||shared?.effect==='dash'||shared?.effect==='thrust')return shared;
    const x=labSymbol(a), y=labSymbol(b);
    const rule=x && y && labRecipe(x,y);
    // Use the selected module's animations for faces and flowers regardless
    // of which tray made them. Lab-only sessions keep their own recipe set.
    if((regular && !activeThemes.size) || rule?.face || rule?.actor==='🌷')return rule;
    if(rule && !shared)return rule;
    // Tropical fish share only the fishing recipes, not the small fish's identity.
    if(hasLab(3) && hasTheme('hydro') && (a==='🐠'||b==='🐠')){
      const first=a==='🐠'?'fish':a, second=b==='🐠'?'fish':b;
      const mapped=hydroRecipe(first,second,false);
      if(mapped)return {...mapped,actor:mapped.actor===first?a:b,ingredient:mapped.actor===first?b:a};
    }
  }
  return hydro ? hydroRecipe(a,b,regular && activeThemes.size===1 && !inLab() && hasTheme('hydro')) : findRecipe(a,b);
}
const moneySlots = ['money','dollar','greedy','nothing','flyingMoney','slightSmile'];
const cashFaces = new Map(['slightSmile','crying','teary'].map(kind=>[art[kind].src,kind]));
const hydroSlots = ['water','fish','kelp','cat','rod','caterpillar','bucket','fire','snowflake','ghost','dollar'];
const catchDollar={actor:'rod',ingredient:'dollar',effect:'cashLift',result:'flyingMoney',duration:390,name:'钓起美元，长翅飞走'};
const catchBag={...catchDollar,ingredient:'money',name:'钓起钱袋，长翅飞走'};
function weatherBlocked(rule){
  return regular && !hasTheme('weather') && rule?.weather && !(hasTheme('hydro') && rule.thermal);
}
function isFishMeal(rule){
  return rule?.effect==='fishMeal';
}
function feedFish(fish,food,rule) {
  fish.meal = {rule,elapsed:0,foodRadius:food.radius,growth:isFishMeal(rule)?3:0,
    offset:Matter.Vector.sub(food.body.position,fish.body.position)};
  world.remove(food);
}
function hydroRecipe(a,b,themeOnly=true) {
  if ((a==='rod' && b==='dollar') || (b==='rod' && a==='dollar')) return catchDollar;
  if ((a==='rod' && b==='money') || (b==='rod' && a==='money')) return catchBag;
  if (themeOnly && (a==='rain_cloud' || b==='rain_cloud' || a==='seedling' || b==='seedling')) return;
  if ((a==='fish' && b==='kelp') || (a==='kelp' && b==='fish')) return fishMeal;
  if (a==='caterpillar' || b==='caterpillar') {
    const other = a==='caterpillar' ? b : a;
    if (other==='fish') return wormMeal;
  }
  return findRecipe(a,b);
}
let hydro = null;
function updateOceanFlood(pool,now){
  let count=0;
  if(hasStandingWater()){
    for(const piece of pieces.values()){
      if(!oceanTrash.has(piece.kind) || (piece.body===drag?.body && !preview.hidden))continue;
      const {x,y}=piece.body.position;
      if(x>=0 && x<=width && y-piece.radius<height && y+piece.radius>=pool.surface(x))count++;
    }
  }
  hydro.trashCount=count;
  // Ignore brief contact loss at the waterline.
  if(count>=5)hydro.floodUntil=now+180;
  const rising=now<hydro.floodUntil;
  hydro.floodProgress=Math.max(0,Math.min(1,hydro.floodProgress+step/(rising?700:-1100)));
  hydro.flood=foodEase(hydro.floodProgress,0,1);
}
function waterline(pool,x,now) {
  if(hydro?.flood===1)return 0;
  if(hydro?.ice?.solid)return hydro.ice.level;
  const level=pool.surface(x);
  if (!hydro?.impacts.length || reducedMotion.matches || !pool.volume) return level;
  let ripple = 0;
  for (const hit of hydro.impacts) {
    const age = now-hit.time;
    const distance = Math.abs(x-hit.x);
    const phase = (distance-age*.53)/36;
    if (Math.abs(phase)<3) {
      ripple += hit.strength*Math.cos(phase*2.4)*Math.exp(-phase*phase*.65)*(1-age/1450)**2;
    }
  }
  return Math.min(height,level-Math.max(-12,Math.min(18,ripple))*Math.min(1,level/18));
}
function drawPoolWater(pool,now){
  if(pool.volume<=0)return;
  const flood=hydro?.flood||0;
  const level=flood===1 ? 0 : hydro?.ice?.solid ? hydro.ice.level : pool.surface(0);
  const tint=ctx.createLinearGradient(0,level,0,height);
  tint.addColorStop(0,flood ? `rgba(${147-45*flood},${227-35*flood},${246-25*flood},${.612+.06*flood})` : '#93e3f69c');
  tint.addColorStop(1,flood ? `rgba(${84-31*flood},${182-36*flood},${228-37*flood},${.69+.06*flood})` : '#54b6e4b0');
  ctx.fillStyle=tint;
  if(!hydro?.impacts.length || reducedMotion.matches || hydro.ice?.solid || flood===1){
    ctx.fillRect(0,level,width,height-level);
    return;
  }
  ctx.beginPath();ctx.moveTo(0,height);
  for(let x=0;x<width;x+=4)ctx.lineTo(x,waterline(pool,x,now));
  ctx.lineTo(width,waterline(pool,width,now));
  ctx.lineTo(width,height);ctx.fill();
}
function dissolveDrop(piece,pool,now,surface) {
  const {x} = piece.body.position;
  hydro.target = Math.min(hydro.capacity,hydro.target+hydro.capacity/10);
  hydro.drainAt = now+60000;
  hydro.impacts.push({x,time:now,strength:Math.min(20,piece.radius*.75)});
  // Seed the impact column so even the first drop can throw a splash.
  pool.add(Math.max(0,Math.min(155,hydro.target-pool.volume-pool.incoming)),x);
  const splash = pool.take(x,Math.min(120,pool.volume*.8));
  for (let i=0;i<10;i++) {
    const side = i%2 ? 1 : -1;
    const vx = side*(.08+Math.random()*.24);
    reactions.water.launch(pool,x,surface-2,splash/10,vx,-.27-Math.random()*.24);
  }
  world.remove(piece);
}
function surfaceReaction(piece,pool,now){
  const {body,kind,radius}=piece;
  if(piece.cooldown || piece.lift || (body===drag?.body && !preview.hidden))return false;
  if(kind!=='fire' && kind!=='🔥')return false;
  const scene=reactions.weather?.scene;
  const {x,y}=body.position;
  const surface=waterline(pool,x,now);
  if(hasStandingWater() && y+radius>=surface){
    // The ripple and rising steam are visual only. Neither moves water out of the pool.
    hydro.impacts.push({x,time:now,strength:6});
    hydro.steam.push({x,y:surface,r:radius,start:now,phase:body.id});
    world.remove(piece);
    announceReaction({actor:kind,ingredient:'water'},'puff');
    return true;
  }
  if(scene?.kind!=='rain_cloud'||scene.hits.has(body.id)||scene.age<=200+body.id%9*75)return false;
  scene.hits.add(body.id);
  const rule={...findRecipe('fire','rain_cloud'),actor:kind};
  piece.reaction={rule,elapsed:0,fromSurface:true,offset:{x:0,y:radius},foodRadius:radius};
  if(!body.isStatic)Body.setVelocity(body,{x:body.velocity.x*.25,y:-6});
  return true;
}
function updateHydrology(now) {
  const pool = reactions.water.mainPool;
  advancePoolIce(pool,now);
  const frozen=hydro.ice?.solid;
  hydro.impacts = hydro.impacts.filter(hit=>now-hit.time<1450);
  hydro.steam=hydro.steam.filter(v=>now-v.start<1250);
  for (const piece of [...pieces.values()]) {
    if (piece.reaction || piece.vortex) continue;
    if(!frozen && surfaceReaction(piece,pool,now))continue;
    if (isWaterDrop(piece.kind)) {
      if (frozen || piece.body.isStatic || piece.lift) continue;
      const {x,y} = piece.body.position;
      const surface = waterline(pool,x,now);
      if (piece.body===drag?.body && !preview.hidden) continue;
      if (piece.floorHit || (pool.volume>0 && y+piece.radius>=surface)) {
        dissolveDrop(piece,pool,now,surface);
      }
    } else if (piece.meal) {
      piece.meal.elapsed += step;
      if (piece.meal.elapsed>=380) {
        const growth=piece.meal.growth;
        if(growth){
          const scale = (piece.radius+growth)/piece.radius;
          modules['physics/resizeBody'].resizeBody(piece.body,scale,scale);
          piece.radius+=growth;
          piece.meals=(piece.meals || 0)+1;
        }
        markMixResult(piece);
        announceReaction(piece.meal.rule,piece.kind);
        delete piece.meal;
      }
    }
  }
  const previousFlood=hydro.flood;
  if(oceanChallengeEnabled() && !frozen)updateOceanFlood(pool,now);
  if (frozen || hydro.flood>0) hydro.drainAt+=step;
  else if (now>=hydro.drainAt) hydro.target = Math.max(0,hydro.target-hydro.capacity*step/90000);
  // Only the surge may exceed the normal water limit. Cleanup leaves the original water.
  const target=hydro.target+(pool.capacity-hydro.target)*hydro.flood;
  // Airborne splash particles still count toward the same reservoir.
  const delta = target-pool.volume-Math.max(0,pool.incoming);
  const raining=reactions.weather?.scene?.kind==='rain_cloud';
  if (delta>0) {
    // Let the first drop fill normally even if five pieces are already on the floor.
    const surge=Math.max(0,hydro.flood-previousFlood)*(pool.capacity-hydro.target);
    const gradual=Math.max(0,delta-surge);
    pool.add(hydro.flood===1 || raining || delta<1 ? delta : delta-gradual*Math.exp(-step/170));
  }
  if (delta<0 && pool.volume>0) {
    const remaining = Math.max(0,pool.volume+delta);
    const ratio = remaining/pool.volume;
    for (let i=0;i<pool.cells.length;i++) pool.cells[i]*=ratio;
    pool.volume = remaining;
  }
}
function swim(piece,now,surface) {
  const {body,radius} = piece;
  const {x,y} = body.position;
  const room=height-surface-2*radius;
  if (y<surface || room<0 || piece.lift || piece.reboundUntil>now) return;
  const puffer=piece.kind==='🐡';
  const phase=body.id*2.4;
  if (!piece.direction) piece.direction=x<width/2?1:-1;
  if (x<radius+12) piece.direction = 1;
  if (x>width-radius-12) piece.direction = -1;

  // Each fish keeps its own depth. Short glides stay small even in deep water.
  const lane=.5+.23*Math.sin(phase);
  const t=now*(puffer ? .00058 : .00084)*(1+.13*Math.cos(phase));
  const drift=.72*Math.sin(t+phase)+.28*Math.sin(t*1.73-phase);
  const target=surface+radius+room*lane+Math.min(room*.12,puffer?10:17)*drift;
  const limit=puffer ? .58 : 1.05;
  const vy=Math.max(-limit,Math.min(limit,(target-y)*.052));

  // Coast into the turn and pick up speed gradually on the way out.
  const ahead=(piece.direction>0?width-x:x)-radius;
  const pace=puffer ? (piece.puff ? .32 : .82) : 1.85;
  const speed=pace*(1+.13*Math.cos(2.3*t+phase))*(.28+.72*foodEase(ahead,12,65));
  piece.cruiseSpeed??=speed;
  piece.cruiseSpeed+=(speed-piece.cruiseSpeed)*.13;
  // Compensate for gravity after the water's drag is applied.
  Body.setVelocity(body,{x:piece.direction*piece.cruiseSpeed,y:vy-.38});
  // The sprite is mirrored before rotation, so both headings use the same pitch.
  const pitch=-vy*.16+.016*Math.sin(3*t+phase);
  const delta=pitch-body.angle;
  Body.setAngle(body,body.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*.14);
  Body.setAngularVelocity(body,0);
}
const fishFlightDuration = 1850;
function handleRodContact(rod,item,now){
  if(!hydro || hydro.ice?.solid || rod.bait || rod.catch || item.reaction || item.lift)return;
  if(reactionKind(item.kind)==='caterpillar' && !item.rod){
    if(drag?.body===item.body)releaseDrag();
    rod.bait=item;
    item.rod=rod;
    rod.castAt=now;
    const side=Math.sign(item.body.position.x-rod.body.position.x)||-1;
    Body.setVelocity(item.body,{x:side*2.6,y:1.2});
  }else if((item.kind==='dollar'||item.kind==='money') && !(item.hookedUntil>now) && !(rod.restUntil>now)){
    if(drag?.body===item.body)releaseDrag();
    hookFish(rod,item,now);
  }
}
function rodTip(rod,scaleY=1){
  const {angle,position}=rod.body;
  const a=angle+(rod.sway||0);
  return {
    x:position.x+rod.radius*(-.59*Math.cos(a)+.84*Math.sin(a)),
    y:position.y-rod.radius*scaleY*(.59*Math.sin(a)+.84*Math.cos(a))
  };
}
function hookFish(rod,fish,now) {
  rod.catch = fish;
  rod.bite = now;
  rod.restUntil = 0;
  fish.hookedUntil = now+2400;
}
function moveBait(rod,fish,now) {
  const bait = rod.bait.body;
  const anchor = rodTip(rod);
  const delta = Matter.Vector.sub(bait.position,anchor);
  const distance = Matter.Vector.magnitude(delta);
  const axis = Matter.Vector.normalise(delta);
  const speed = Matter.Vector.dot(Matter.Vector.sub(bait.velocity,rod.body.velocity),axis);
  // The line pulls when taut and falls slack as the worm swings back.
  const length=rod.lineLength;
  const pull = distance>length ? Math.min(12,Math.max(0,(distance-length)*.14+speed*.45)) : 0;
  if (!bait.isStatic) {
    Body.setVelocity(bait,{x:bait.velocity.x-axis.x*pull,y:bait.velocity.y-axis.y*pull});
  }
  if (!rod.body.isStatic && pull>0) {
    Body.setVelocity(rod.body,Matter.Vector.add(rod.body.velocity,Matter.Vector.mult(axis,pull*.16)));
  }
  const pool = reactions.water.mainPool;
  if (now-rod.castAt<280 || !pool.volume || bait.position.y<waterline(pool,bait.position.x,now)) return;
  for (const swimmer of fish) {
    const pos = swimmer.body.position;
    if (swimmer.meal || swimmer.hookedUntil>now || pos.y<waterline(pool,pos.x,now)) continue;
    const toBait = Matter.Vector.sub(bait.position,pos);
    const gap = Matter.Vector.magnitude(toBait);
    if (gap>325) continue;
    swimmer.direction = Math.sign(toBait.x) || 1;
    Body.setVelocity(swimmer.body,Matter.Vector.mult(Matter.Vector.normalise(toBait),Math.min(4.6,gap*.08)));
  }
}
function updateFishing(now) {
  if (hydro.flights.length) {
    hydro.flights = hydro.flights.filter(flight=>now-flight.start<fishFlightDuration);
  }
  if(hydro.ice?.solid)return;
  const pool = reactions.water.mainPool;
  const targets = [...pieces.values()].filter(p=>!p.vortex && (isSmallFish(p.kind)||p.kind==='dollar'||p.kind==='money') && !p.reaction && p.body!==drag?.body);
  const fish=targets.filter(p=>isSmallFish(p.kind));
  for (const rod of pieces.values()) {
    if (rod.kind!=='rod'||rod.vortex||(rod.body===drag?.body&&!preview.hidden)) continue;
    const {x,y} = rod.body.position;
    const surface = waterline(pool,x,now);
    const fishing = pool.volume>0 && (Math.abs(y-surface)<rod.radius+12 || (rod.catch && y<surface));
    rod.sway = fishing ? .1*Math.sin(now/340+rod.body.id) : 0;
    if (rod.bait) {
      const age=now-rod.castAt;
      rod.sway+=.24*Math.sin(age/78)*Math.exp(-age/430);
      rod.lineLength=84+58*foodEase(age,100,540);
      moveBait(rod,fish,now);
      continue;
    }
    if (rod.catch && !targets.includes(rod.catch)) rod.catch = null;
    if ((!fishing && !rod.catch) || now<rod.restUntil) continue;
    if (!rod.catch) {
      const target = targets.find(p=>{
        const pos = p.body.position;
        if(!isSmallFish(p.kind))return now>=(p.hookedUntil||0) && Math.abs(pos.x-x)<85 &&
          pos.y+p.radius>=waterline(pool,pos.x,now)-4 && pos.y-y<160;
        return !p.meal && now>=(p.hookedUntil || 0) && pos.y>=surface &&
          Math.abs(pos.x-x)<75 && pos.y-y<160;
      });
      if (!target) continue;
      hookFish(rod,target,now);
    }
    const target = rod.catch.body;
    const t = Math.min(1,(now-rod.bite)/550);
    rod.sway += -.32*Math.sin(t*Math.PI*2);
    const side = x>width/2 ? -1 : 1;
    const dx = x+side*56-target.position.x;
    const dy = y+32-52*t*t-target.position.y;
    Body.setVelocity(target,{x:dx*.11,y:dy*.13});
    if (t===1) {
      if (!isSmallFish(rod.catch.kind)) {
        const rule=rod.catch.kind==='money'?catchBag:catchDollar;
        rod.catch.reaction={rule,elapsed:0,offset:{x:0,y:0}};
        rod.catch.heading=side;
        Body.setVelocity(target,{x:side*2.2,y:-8});
        Body.setAngularVelocity(target,0);
      } else if (Math.random()<.4) {
        hydro.flights.push({...target.position,side,start:now,radius:rod.catch.radius,kind:rod.catch.kind});
        world.remove(rod.catch);
      } else {
        Body.setVelocity(target,{x:side*3,y:-6});
        Body.setAngularVelocity(target,.16);
      }
      if(fishing)hydro.impacts.push({x,time:now,strength:10});
      rod.catch = null;
      rod.restUntil = now+2200;
    }
  }
}
function catchPath({x,y,radius,side},elapsed){
  const t=Math.min(1,elapsed/fishFlightDuration);
  const flap=Math.sin(elapsed*Math.PI/125);
  const grow=Math.min(1,elapsed/240);
  return {t,flap,grow,x:x+side*width*.38*t*t,y:y-(y+radius*3)*(1-(1-t)**2)+5*flap*grow};
}
function drawFlyingFish(scaleY) {
  for (const flight of hydro.flights) {
    const {radius,side,start} = flight;
    const {x,y,t,flap,grow}=catchPath(flight,physics.timing.timestamp-start);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(-side,scaleY);
    ctx.rotate(.42-.24*t);
    for (const direction of [-1,1]) {
      ctx.save();
      ctx.translate(direction*radius*.12,-radius*.08);
      ctx.scale(direction,1);
      ctx.rotate(-.28+flap*.46);
      const size = radius*grow;
      ctx.translate(size*.78,-size*.7);
      stamp('wing',size);
      ctx.restore();
    }
    stamp(flight.kind,radius);
    ctx.restore();
  }
}
function drawFishingLines(scaleY) {
  ctx.save();
  ctx.strokeStyle = '#617f91b0';
  ctx.lineWidth = 1.6;
  for (const rod of pieces.values()) {
    const endpoint = rod.bait || rod.catch;
    if (!endpoint || !pieces.has(endpoint.body.id)) continue;
    const end = endpoint.body.position;
    const {x:tipX,y:tipY}=rodTip(rod,scaleY);
    const age=physics.timing.timestamp-(rod.bait?rod.castAt:rod.bite);
    const cast=foodEase(age,0,rod.bait?240:130);
    const dx=end.x-tipX,dy=end.y-tipY;
    const slack=rod.bait?Math.max(0,(rod.lineLength||84)-Math.hypot(dx,dy)):0;
    const swing=rod.bait?Math.sin(age/110)*Math.exp(-age/600)*15:0;
    const bow=Math.min(slack*.54,Math.max(0,height-Math.max(tipY,end.y)))+18*(1-cast);
    const bend=swing-6;
    // Trace just the deployed part of the curve, keeping the line attached to the tip.
    const x=tipX+dx*cast+2*cast*(1-cast)*bend;
    const y=tipY+dy*cast+2*cast*(1-cast)*bow;
    ctx.beginPath();
    ctx.moveTo(tipX,tipY);
    ctx.quadraticCurveTo(tipX+cast*(dx/2+bend),tipY+cast*(dy/2+bow),x,y);
    ctx.stroke();
    if(rod.bait){
      const pulse=Math.sin(Math.PI*foodEase(age,210,510));
      ctx.fillStyle='#e69044';
      ctx.beginPath();
      ctx.arc(x,y,3.4,0,Math.PI*2);
      ctx.fill();
      if(pulse>0){
        ctx.save();
        ctx.globalAlpha*=pulse;
        ctx.strokeStyle='#eba842';
        ctx.beginPath();
        ctx.arc(end.x,end.y,endpoint.radius+3+9*foodEase(age,210,510),0,Math.PI*2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
const spaceSlots = ['dish','ufo','ox','cow','chick','egg','horse','slightSmile','moon'];
// Keep the original random exclusives. An emoji shared by several themes has
// one chance in the draw, regardless of which spelling its tray uses.
const randomKinds = [...new Set([
  ...baseKinds,...Object.keys(weatherTypes),
  ...regularSlots,...spaceSlots,...hydroSlots,...weatherSlots,...ghostSlots,...moneySlots,
  ...labGroups.flatMap(group=>[...group.trays.join('')])
].map(reactionKind))];
const openingKinds = randomKinds.filter(kind=>!['dish','ufo','jar'].includes(kind) && !oceanLimits.has(kind));
function updateMoney(now) {
  const flying = [];
  const chasers = [];
  for (const piece of pieces.values()) {
    const {body,kind} = piece;
    if (body.isStatic || piece.reaction) continue;
    if (reactionKind(kind)==='greedy') chasers.push(piece);
    if (kind!=='flyingMoney') continue;
    if(piece.castFlight){
      const flight=piece.castFlight;
      const pos=catchPath(flight,now-flight.start);
      if(pos.y < -piece.radius || pos.t>=1){
        world.remove(piece);
        continue;
      }
      Body.setPosition(body,{x:pos.x,y:Math.max(piece.radius,pos.y)});
      Body.setVelocity(body,{x:0,y:0});
      Body.setAngle(body,.16*pos.flap);
      piece.flightOffset=Math.min(0,pos.y-piece.radius);
      flying.push(piece);
      continue;
    }
    piece.airTime = (piece.airTime || 0)+step;
    if (piece.airTime>=6500) {
      world.remove(piece);
      continue;
    }
    const {x,y} = body.position;
    const phase = now/380+body.id;
    const altitude = piece.airTime>5500 ? 22 : 95+42*Math.sin(phase);
    if (!piece.heading || x<32 || x>width-32) piece.heading = x<width/2 ? 1 : -1;
    Body.setVelocity(body,{
      x:piece.heading*(2.4+.7*Math.cos(phase)),
      y:Math.max(-6,Math.min(4,(altitude-y)*.075))-.28
    });
    Body.setAngle(body,.22*Math.sin(phase*2));
    Body.setAngularVelocity(body,0);
    flying.push(piece);
  }
  for (const face of chasers) {
    let nearest, distance=330;
    for (const cash of flying) {
      const offset = Matter.Vector.sub(cash.body.position,face.body.position);
      const gap = Matter.Vector.magnitude(offset);
      if (gap<distance) {
        nearest=offset;
        distance=gap;
      }
    }
    if (nearest) Body.setVelocity(face.body,Matter.Vector.mult(Matter.Vector.normalise(nearest),4.8));
  }
}
let antenna = null;
function startWater() {
  const pool=reactions.water.mainPool;
  pool.maxDepth=height*.7;
  hydro = {target:0,capacity:pool.capacity,drainAt:Infinity,impacts:[],flights:[],steam:[],
    trashCount:0,floodUntil:0,floodProgress:0,flood:0};
  if(oceanChallengeEnabled())pool.maxDepth=height;
}
function startRandomThemes() {
  startWater();
  antenna = {dish:null,flight:null};
}
const flightTravel = 1100, flightHover = 4800;
const soloResults = {
  chick:['egg'], egg:['chick'], ox:['cow'], cow:['milk'], horse:['zebra'], slightSmile:['alien','robot']
};
function placeDish(x,y,radius) {
  const dish = world.spawn(x,y,'dish',radius);
  if(!dish)return;
  antenna.dish = dish;
  antenna.signal = -Infinity;
  dish.body.collisionFilter.mask = 0;
  Body.setStatic(dish.body,true);
  dish.drop = {start:physics.timing.timestamp,y};
  refreshSlots[slots.indexOf('dish')]?.();
}
function callShip(delay) {
  const arrival = physics.timing.timestamp + delay;
  if (antenna.flight) {
    antenna.flight.arrival = Math.min(antenna.flight.arrival,arrival);
    return;
  }
  antenna.flight = {
    arrival, side:Math.random()<.5 ? -1 : 1,
    limit:3+Math.floor(Math.random()*3), cargo:[], released:0
  };
}
function ejectCargo(entry,index,count){
  const product=releaseCargoPiece(entry,physics.timing.timestamp);
  if(product && !product.body.isStatic){
    const vx=(index-(count-1)/2)*Math.min(3.5,17/Math.max(1,count-1));
    Body.setVelocity(product.body,{x:vx,y:7});
    Body.setAngularVelocity(product.body,vx*.025);
    product.popElapsed=0;
  }
  if(!entry.muted)announceReaction(entry.rule,stateResults[entry.rule.effect]?.[0]||entry.kind,entry.inputs);
}
function updateSpace(now) {
  const {dish,flight} = antenna;
  if (dish?.drop) {
    const t = Math.min(1,Math.max(0,(now-dish.drop.start-170)/600));
    const floor = height-dish.radius-4;
    const progress = t<.76 ? (t/.76)**2 : 1-.055*Math.sin((t-.76)/.24*Math.PI);
    Body.setPosition(dish.body,{x:dish.body.position.x,y:dish.drop.y+(floor-dish.drop.y)*progress});
    if (t===1) delete dish.drop;
  }
  if (!flight) return;
  const elapsed = now-flight.arrival-flightTravel;
  if (elapsed>=flightHover+flightTravel) {
    antenna.flight = null;
    return;
  }
  if (elapsed<450) return;
  if (elapsed<1750 && flight.cargo.length<flight.limit && elapsed>=(flight.nextPull || 0)) {
    const candidates = [...pieces.values()].filter(p=>
      p!==dish && !p.sharkPass && !p.vortex && !p.hole && p.kind!=='🛸' && !p.contents &&
      !p.reaction && !p.sleepRemaining && !p.meal && p.body!==drag?.body &&
      !p.rod && !p.bait && !p.catch && !(p.hookedUntil>now) && !p.castFlight &&
      !p.lift && !p.load && !p.ascent && !hydro?.ice?.trapped.has(p.body.id) &&
      !reactions.water.carried.get(p));
    if (candidates.length) {
      const p = candidates[Math.floor(Math.random()*candidates.length)];
      flight.cargo.push(collectCargoPiece(p,elapsed));
      world.remove(p);
      flight.nextPull = elapsed+185;
    }
  }
  if (elapsed<2700) return;
  flight.products??=resolveCargo(flight.cargo);
  const count=flight.products.length;
  // Even a fully grown chick with bonus peppers must finish before takeoff.
  const interval=Math.min(160,1350/Math.max(1,count-1));
  while(flight.released<count && elapsed>=3150+flight.released*interval){
    const index=flight.released++;
    const entry=flight.products[index];
    const release=()=>ejectCargo(entry,index,count);
    if(entry.effectOnly)release();
    else deliverProduct(entry.kind,release);
  }
}
function sendSignal() {
  const now = physics.timing.timestamp;
  antenna.signal = now;
  callShip(2500);
}
function drawSpace(scaleY) {
  const now = physics.timing.timestamp;
  if (antenna.flight && now >= antenna.flight.arrival) {
    drawFlight(now-antenna.flight.arrival, scaleY);
  }
  if (!antenna.dish) return;
  const elapsed = now - antenna.signal;
  ctx.save();
  ctx.translate(antenna.dish.body.position.x,antenna.dish.body.position.y);
  ctx.scale(1,scaleY);
  for (let i=0; i<4; i++) {
    const t = (elapsed-i*350)/1400;
    if (t<0 || t>=1) continue;
    ctx.strokeStyle = 'rgba(58,169,217,' + (1-t)*.7 + ')';
    ctx.lineWidth = 4-2*t;
    ctx.beginPath();
    ctx.arc(0,0,40+165*t,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.restore();
}
function drawLiftedCargo(item,x,y,scaleY,elapsed){
    const t = (elapsed-item.start)/900;
    if (t<0 || t>=1) return;
    const pull = t*t*(3-2*t);
    ctx.save();
    ctx.translate(item.x+(x-item.x)*pull, item.y+(y-item.y)*t*t);
    ctx.scale(1,scaleY);
    ctx.rotate(item.angle+t*Math.PI*1.6);
    if(item.appleFed && reactionKind(item.kind)==='caterpillar')ctx.filter=appleTint;
    stamp(item.isSquare?'squareChick':item.kind,item.radius*(1-t**4));
    ctx.restore();
  }
function drawFlight(flight, scaleY) {
  const travel = flightTravel, hover = flightHover;
  const duration = travel*2+hover;
  const departing = flight > travel+hover;
  const t = Math.min(1,flight/travel,(duration-flight)/travel);
  const distance = (1-t)**3;
  const x = width/2 + antenna.flight.side*(departing ? -1 : 1)*(width/2+80)*distance;
  const bob = flight>travel && flight<travel+hover
    ? 6*Math.sin((flight-travel)*4*Math.PI/hover) : 0;
  const y = height*.21 - 62*distance + bob;
  if (flight > travel && !departing) drawBeam(x,y+12*scaleY,flight-travel,hover);
  const elapsed = flight-travel;
  for(const item of antenna.flight.cargo)drawLiftedCargo(item,x,y,scaleY,elapsed);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1,scaleY);
  if (antenna.flight.cargo.length && elapsed>2650 && elapsed<3150) {
    const pulse = 1+.13*Math.sin((elapsed-2650)*Math.PI/250);
    ctx.scale(pulse,pulse);
  }
  // Level the original 12-degree tilt while hovering.
  ctx.rotate(-Math.PI/15 + antenna.flight.side*(departing ? .2 : -.2)*Math.sin(Math.PI*t));
  ctx.drawImage(art.ufoBody,-60,-60,120,120);
  ctx.restore();
}
function drawBeam(x,top,elapsed,hover,floor=height) {
  const t = Math.min(1,elapsed/720,(hover-elapsed)/620);
  if (t<=0) return;
  const open = t*t*(3-2*t);
  const pulse = Math.sin(elapsed*Math.PI/950);
  const spread = open*(116+10*pulse);
  const bottom = top+(floor-14-top)*open;
  const beam = ctx.createLinearGradient(0,top,0,bottom);
  beam.addColorStop(0,'#ffd983');
  beam.addColorStop(.45,'#ffdf817a');
  beam.addColorStop(1,'#ffe58440');
  ctx.save();
  ctx.globalAlpha = open;
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x-25,top);
  ctx.lineTo(x+25,top);
  ctx.lineTo(x+spread,bottom);
  ctx.lineTo(x-spread,bottom);
  ctx.fill();
  ctx.fillStyle = '#ffdb6880';
  ctx.beginPath();
  ctx.ellipse(x,bottom,spread,11*open,0,0,2*Math.PI);
  ctx.fill();
  ctx.restore();
}
const autoPairChance = 0.5;
// Share the real drop checks with the random tray. Suggestions mustn't make
// an automatic hit more likely or bypass growth and feeding limits.
function canPairDrop(kind,p) {
  if (p.kind==='jar') return !p.contents.length && weatherTypes[reactionKind(kind)];
  if(reactionKind(kind)==='caterpillar' && p.kind==='rod')return !p.bait && !p.catch;
  if(kind==='rod' && reactionKind(p.kind)==='caterpillar')return !p.rod && !p.reaction;
  const rule=sceneRecipe(kind,p.kind);
  if(p.vortex)return false;
  if(p.sleepRemaining && rule?.effect==='sleep')return false;
  if (weatherBlocked(rule) || rule?.effect==='hunt') return false;
  if (rule?.effect==='puffUp' && p.bigPuffUntil>physics.timing.timestamp) return false;
  if (rule?.effect==='elongate' && p.reactionCounts?.elongate) return false;
  if (rule?.effect==='snowGrow' && p.reactionCounts?.snowGrow>=3) return false;
  if (p.meal || (isFishMeal(rule) && p.meals>=2)) return false;
  if (!rule || (rule.effect==='grow' && isFullChick(p))) return false;
  return !p.reaction || (rule.effect==='grow' && p.reaction.rule.effect==='grow');
}
const randomRoles=['any','any','any','match','match','next'];
function markMixResult(piece){
  if(!regular)piece.mixResultAt=physics.timing.timestamp;
}
function mixMatches(kind,p){
  if(p.vortex || p.ascent || p.lift || (p.body && hydro?.ice?.trapped.has(p.body.id)))return false;
  if(kind==='jar' || p.kind==='jar'){
    if(p.capture || p.reaction || p.contents?.length)return false;
    const weather=kind==='jar'?reactionKind(p.kind):kind;
    return weatherTypes[weather] && ![...pieces.values()].some(q=>
      q.contents?.[0]===weather || q.capture?.kind===weather);
  }
  return canPairDrop(kind,p);
}
function randomPick(pool){return pool[Math.floor(Math.random()*pool.length)]}
function dealRandomTray(onlyIndex){
  const full=onlyIndex===undefined;
  const next=full?[]:slots.slice();
  if(!full)next[onlyIndex]=undefined;
  // A manual refresh replaces every icon. A drop changes only its own slot.
  const pool=randomKinds.filter(k=>!slots.includes(k) && !oceanAtLimit(k) &&
    !(antenna?.flight && (k==='ufo'||(k==='dish' && antenna.dish))));
  const board=[...pieces.values()];
  function followUp(){
    const recent=board.filter(p=>p.mixResultAt!==undefined && physics.timing.timestamp-p.mixResultAt<30000)
      .sort((a,b)=>b.mixResultAt-a.mixResultAt);
    for(const p of recent){
      const choices=pool.filter(k=>mixMatches(k,p));
      if(!choices.length)continue;
      if(p.redWorms && choices.includes('fire'))return 'fire';
      if(p.appleFed && choices.includes('🍃'))return '🍃';
      return randomPick(choices);
    }
  }
  function take(i,kind){
    next[i]=kind;
    pool.splice(pool.indexOf(kind),1);
  }
  // Reserve scarce matches before filling the unrestricted slots. If there
  // is no recent product, try to complete a pair already in the new tray.
  const chain=randomRoles.indexOf('next');
  if(full || onlyIndex===chain){
    const kind=followUp();
    if(kind)take(chain,kind);
  }
  for(const role of ['match','any','next']){
    randomRoles.forEach((slotRole,i)=>{
      if(slotRole!==role || next[i])return;
      let choices;
      if(role==='match' || (!full && role==='next')){
        choices=pool.filter(k=>board.some(p=>mixMatches(k,p)));
      }
      if(role==='next' && !choices?.length){
        const others=next.filter(Boolean).map(kind=>({kind,contents:[]}));
        choices=pool.filter(k=>others.some(p=>mixMatches(k,p)));
      }
      take(i,randomPick(choices?.length?choices:pool));
    });
  }
  slots=next;
  if(full)refreshSlots.forEach(refresh=>refresh());
  else refreshSlots[onlyIndex]();
}
const trayCapacity=Math.max(randomRoles.length,regularSlots.length,spaceSlots.length,weatherSlots.length,
  ghostSlots.length,hydroSlots.length,moneySlots.length,...labGroups.flatMap(g=>g.trays.map(page=>[...page].length)));
const refreshSlots = Array.from({length:trayCapacity},(_,index) => {
  const button = document.createElement('button');
  const icon = document.createElement('img');
  icon.alt='';
  button.append(icon);
  document.querySelector('nav').append(button);
  function show() {
    button.hidden = index >= slots.length;
    button.disabled=oceanAtLimit(slots[index]);
    if (button.hidden) return;
    icon.src = art[slots[index]].src;
    button.setAttribute('aria-label','投入'+artwork[slots[index]][0]);
    if (slots[index]==='◀'||slots[index]==='▶') button.setAttribute('aria-label',index?'下一组材料':'上一组材料');
    if (slots[index] === 'dish') button.setAttribute('aria-label',antenna?.dish?'发送信号':'放置卫星天线');
    if (slots[index] === 'ufo') button.setAttribute('aria-label','召唤飞碟');
  }
  show();
  function drop(kind) {
    if(kind==='🦈'){
      world.spawn(0,0,kind);
      return;
    }
    if(kind==='🐳' && startSurfaceWhale(physics.timing.timestamp))return;
    if (kind==='jar') {
      world.spawn(60+Math.random()*(width-120),58,kind,56);
      return;
    }
    const targets = [...pieces.values()].filter(p=>canPairDrop(kind,p));
    const autoPair = targets.length > 0 && Math.random() < autoPairChance;
    let x = 24+Math.random()*(width-48);
    if (autoPair) {
      x = targets[Math.floor(Math.random()*targets.length)].body.position.x;
    } else {
      for (let tries=0; tries<10 && targets.some(({body})=>x>body.bounds.min.x-24 && x<body.bounds.max.x+24); tries++) {
        x = 24+Math.random()*(width-48);
      }
    }
    const y=kind==='🫧' && hasStandingWater() && !hydro.ice?.solid ? height-24 : 24;
    const dropped = world.spawn(Math.max(24,Math.min(width-24,x)),y,kind);
    if (dropped && !autoPair) dropped.freeFallUntil = physics.timing.timestamp+1100;
  }
  button.onclick = () => {
    if(oceanGame || button.disabled || atlas.open || pausePanel.open)return;
    const kind = slots[index];
    if (regular && (kind==='◀'||kind==='▶')) {
      changeLabTray(labPage+(kind==='▶'?1:-1));
      return;
    }
    if(kind!=='ufo' && !(kind==='dish' && antenna?.dish) && !roomForDrop()){
      fullFeedback(button);
      return;
    }
    if (kind==='dish') {
      if (antenna.dish) sendSignal();
      else placeDish(55+Math.random()*(width-110),48,44);
    } else if (kind==='ufo') callShip(0);
    else drop(kind);
    if (regular) return;
    dealRandomTray(index);
  };
  return show;
});
function rerollSlots() {
  if (regular || gameScreen.hidden || atlas.open || pausePanel.open || switchingMode) return;
  dealRandomTray();
  status.textContent = '投放栏已刷新';
}
document.querySelector('.refresh-slots').addEventListener('click',rerollSlots);
document.addEventListener('keydown',event=>{
  if (event.code==='KeyR' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) rerollSlots();
});
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
canvas.style.touchAction = 'none';
let drag = null;
const bin = document.querySelector('.bin');
const preview = document.querySelector('.discard-preview');
function overBin(event) {
  const bounds = bin.getBoundingClientRect();
  return event.clientX >= bounds.left && event.clientX <= bounds.right &&
    event.clientY >= bounds.top && event.clientY <= bounds.bottom;
}
document.querySelector('.clear-trigger').addEventListener('click', () => {
  closeOceanGame();
  releaseDrag();
  for (const piece of pieces.values()) world.remove(piece);
  reactions = new ReactionEngine();
  if (!regular) {
    startRandomThemes();
    dealRandomTray();
  }
  else hydro=null;
  reactionFeed.replaceChildren();
  status.textContent = '容器已清空';
});
function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * width / rect.width,
    y: (event.clientY - rect.top) * height / rect.height
  };
}
function piecesBackToFront() {
  const layer = piece=>piece.kind==='dish' ? 0 : piece.isSquare ? 1 : piece.ascent ? 3 : 2;
  return [...pieces.values()].sort((a,b) => layer(a)-layer(b));
}
function hitBody(point, touch = false) {
  const bodies = piecesBackToFront().filter(p=>!p.hole).map(piece => piece.body);
  const direct = Matter.Query.point(bodies, point).pop();
  if (direct || !touch) return direct;
  // On touchscreens also accept a narrow margin around the actual silhouette.
  let nearest;
  let distance = 8;
  for (const body of bodies) {
    for (const vertex of body.vertices) {
      const gap = Math.hypot(vertex.x - point.x, vertex.y - point.y);
      if (gap < distance) { nearest = body; distance = gap; }
    }
  }
  return nearest;
}
// A dragged body is clamped to the arena. Its off-screen preview must not
// push or react with pieces resting against the left wall.
function setDiscardPreview(outside){
  const filter=drag.body.collisionFilter;
  if(outside){
    drag.savedMask??=filter.mask;
    filter.mask=0;
  }else if(drag.savedMask!==undefined){
    filter.mask=drag.savedMask;
    delete drag.savedMask;
  }
  preview.hidden=!outside;
}
function releaseDrag(event) {
  if (!drag || (event && event.pointerId !== drag.id)) return;
  const { body, id, velocity, lastMove, moved } = drag;
  setDiscardPreview(false);
  drag = null;
  bin.classList.remove('ready');
  bin.classList.remove('pouring');
  preview.classList.remove('tipping');
  Body.setStatic(body, false);
  const flick = event?.type === 'pointerup' && performance.now() - lastMove < 90;
  const limit = Math.min(1, 14 / (Matter.Vector.magnitude(velocity) || 1));
  Body.setVelocity(body, Matter.Vector.mult(velocity, flick ? limit : 0));
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  canvas.style.cursor = 'default';
  const isDish = body===antenna?.dish?.body;
  const piece=pieces.get(body.id);
  const tapped=!moved && event?.type==='pointerup';
  if (isDish) Body.setStatic(body,true);
  if (event?.type === 'pointerup' && overBin(event)) {
    world.remove(piece);
    status.textContent = '已丢弃表情';
  } else if (tapped && (piece?.kind==='hatchingChick'||piece?.kind==='🐣')) {
    if (!piece.reaction) piece.reaction={rule:emergeRule,elapsed:0};
  } else if (tapped && inLab() && labSymbol(piece?.kind)) {
    tapLabPiece(piece);
  } else if (tapped && piece?.contents) {
    emptyJar(piece);
  } else if (tapped && isDish) {
    sendSignal();
  } else if (piece?.isSquare) {
    Body.setStatic(body,true);
  }
}
canvas.addEventListener('pointerdown', event => {
  if(oceanGame)return;
  if (drag || event.button !== 0) return;
  const point = pointerPosition(event);
  if(strikeIce(point)){event.preventDefault();return}
  const body = hitBody(point, event.pointerType === 'touch');
  if (!body) return;
  const caught=pieces.get(body.id);
  if(caught.vortex)releaseTornado(caught,false);
  if(caught.castFlight){
    delete caught.castFlight;
    delete caught.flightOffset;
  }
  if (caught.ascent) {
    body.collisionFilter.mask=caught.ascent.mask;
    delete caught.ascent;
    Body.setStatic(body,false);
    Body.setPosition(body,{x:body.position.x,y:Math.max(caught.radius,body.position.y)});
  }
  delete pieces.get(body.id).freeFallUntil;
  if (pieces.get(body.id).kind==='ghost') pieces.get(body.id).idleMs=0;
  for (const pair of physics.pairs.list) {
    if (pair.bodyA===body || pair.bodyB===body) delete pair.skipDropReaction;
  }
  canvas.setPointerCapture(event.pointerId);
  drag = { body, id: event.pointerId, point, origin:point, offset: Matter.Vector.sub(body.position, point),
    velocity: { x: 0, y: 0 }, lastMove: -Infinity };
  Body.setAngularVelocity(body, 0);
  Body.setStatic(body, true);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', event => {
  if(oceanGame)return;
  const point = pointerPosition(event);
  if (!drag) canvas.style.cursor = iceAt(point) ? 'pointer' : hitBody(point) ? 'grab' : 'default';
  else if (drag.id === event.pointerId) {
    drag.point = point;
    if (Math.hypot(point.x-drag.origin.x,point.y-drag.origin.y)>6) drag.moved=true;
    drag.lastMove = performance.now();
    bin.classList.toggle('ready', overBin(event));
    drag.overBin=overBin(event);
    setDiscardPreview(point.x<0);
    if (!preview.hidden) {
      const piece = pieces.get(drag.body.id);
      preview.src = art[piece.contents?.length ? "jar_"+piece.contents[0] : piece.isSquare ? 'squareChick' : piece.sleepRemaining && piece.kind==='chick' ? 'sleep' : piece.kind].src;
      preview.style.width = (piece.radius * 2 * canvas.clientWidth / width) + 'px';
      const dock=drag.overBin && piece.kind==='bucket' ? bin.getBoundingClientRect() : null;
      preview.style.left = (dock ? dock.left+dock.width/2 : event.clientX) + 'px';
      preview.style.top = (dock ? dock.top+dock.height/2 : event.clientY) + 'px';
    }
  }
});
canvas.addEventListener('wheel', event => {
  if(oceanGame)return;
  if (event.ctrlKey || !event.deltaY) return;
  const body = drag?.body ?? hitBody(pointerPosition(event));
  if (!body) return;
  event.preventDefault();
  if (pieces.get(body.id)?.kind==='ghost') pieces.get(body.id).idleMs=0;
  if (pieces.get(body.id)?.isSquare || pieces.get(body.id)?.kind==='snowman' || body===antenna?.dish?.body) return;
  if (drag?.body===body) { drag.moved=true; drag.rotated=true; }
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
  const delta = Math.max(-120, Math.min(120, event.deltaY * unit));
  Body.setAngularVelocity(body, 0);
  Body.setAngle(body, body.angle + delta * Math.PI / 1200);
}, { passive: false });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, releaseDrag);
}
function moveDraggedBody() {
  if (!drag) return;
  const { body, point, offset } = drag;
  const target = Matter.Vector.add(point, offset);
  if(hydro?.ice?.solid){
    const radius=pieces.get(body.id).radius;
    target.y=Math.max(radius,Math.min(target.y,hydro.ice.level-radius));
  }
  if (body===antenna?.dish?.body) {
    const radius = antenna.dish.radius;
    Body.setPosition(body,{x:Math.max(radius,Math.min(width-radius,target.x)),y:body.position.y});
    return;
  }
  const dx = Math.max(-body.bounds.min.x, Math.min(width - body.bounds.max.x, target.x - body.position.x));
  const dy = Math.max(-body.bounds.min.y, Math.min(height - body.bounds.max.y, target.y - body.position.y));
  const fraction = Math.min(.72, 28 / (Math.hypot(dx, dy) || 1));
  const movement = { x: dx * fraction, y: dy * fraction };
  Body.translate(body, movement);
  drag.velocity.x += (movement.x - drag.velocity.x) * .65;
  drag.velocity.y += (movement.y - drag.velocity.y) * .65;
}
ctx.scale(2,2);
function stamp(kind, radius, halfHeight = radius, opacity = 1) {
  const sprite = art[kind];
  if (!sprite?.naturalWidth || opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  if(kind==='☄')drawCometCore(radius);
  else ctx.drawImage(sprite, -radius, -halfHeight, radius * 2, halfHeight * 2);
  ctx.restore();
}

function drawSwallow(offset, mouthX, mouthY, u, meal) {
  if (u===1) return;
  const travel = u*u*(3-2*u);
  const arc = Math.min(32,Math.hypot(offset.x-mouthX,offset.y-mouthY)*.2);
  const shrink = Math.min(1,.18+.82*(1-u)/.38);
  ctx.save();
  ctx.translate(offset.x+(mouthX-offset.x)*travel,
    offset.y+(mouthY-offset.y)*travel-arc*Math.sin(Math.PI*travel));
  ctx.rotate(.23*Math.sin(u*Math.PI*2));
  if(meal.rule.redWorm)ctx.filter=appleTint;
  stamp(meal.rule.ingredient,meal.foodRadius*shrink);
  ctx.restore();
}

function drawMeal(piece, mouthX, mouthY, t, offsetScaleX=1) {
  const {offset} = piece.reaction;
  drawSwallow({x:offset.x*offsetScaleX,y:offset.y},mouthX,mouthY,t,piece.reaction);
  if(piece.reaction.rule.redWorm && t>.58 && !reducedMotion.matches){
    const u=foodEase(t,.58,1),size=Math.min(26,piece.radius*.56);
    ctx.save();
    ctx.translate(mouthX,mouthY);
    ctx.globalAlpha*=Math.sin(u*Math.PI);
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(side*size*(1+u),-size*(.5+u));
      ctx.rotate(side*.45);
      stamp('fire',size*.54);
      ctx.restore();
    }
    ctx.restore();
  }
  for (const worm of piece.incomingWorms || []) {
    const from = {x:worm.offset.x*offsetScaleX,y:worm.offset.y};
    drawSwallow(from,mouthX,mouthY,modules['reactions/ReactionRules'].approachProgress(worm),worm);
  }
}

function drawEmergence({body,radius:r,reaction},spriteScaleY) {
  const shell=reaction.shell;
  if (!shell) {
    const u=reaction.elapsed/150;
    ctx.rotate(body.angle+.16*Math.sin(u*2*Math.PI));
    stamp('hatchingChick',r*(1-.09*Math.sin(u*Math.PI)));
    return;
  }
  // Both Twemoji faces share the same coordinates. Reveal the feet behind the original shell.
  ctx.save();
  ctx.rotate(body.angle);
  stamp('chick',r);
  ctx.restore();
  const u=(reaction.elapsed-150)/(reaction.rule.duration-150);
  ctx.translate(shell.x-body.position.x,(shell.y-body.position.y)/spriteScaleY);
  ctx.rotate(shell.angle);
  for (const side of [-1,1]) {
    ctx.save();
    ctx.translate(side*r*1.65*u,r*(1.5*u*u-1.4*u));
    ctx.rotate(side*1.6*u);
    ctx.beginPath();
    ctx.rect(side<0 ? -r : 0,-r,r,2*r);
    ctx.clip();
    stamp('shell',r,r,1-u*u);
    ctx.restore();
  }
}

function drawBucket(piece) {
  const {body,radius}=piece;
  const fill=(reactions.water.carried.get(piece)||0)/reactions.water.bucketCapacity;
  ctx.rotate(body.angle);
  ctx.scale(radius/18,radius/18);
  stamp('bucket',18);
  if (!fill) return;
  const y=15-21*fill;
  const slosh=Math.sin(physics.timing.timestamp*.009)*.7+Math.max(-2,Math.min(2,(drag?.body===body?drag.velocity.x:body.velocity.x)*.2));
  ctx.save();
  ctx.beginPath();ctx.moveTo(-13,-6);ctx.lineTo(13,-6);ctx.lineTo(9,15);
  ctx.quadraticCurveTo(0,18,-9,15);ctx.closePath();ctx.clip();
  ctx.beginPath();ctx.moveTo(-14,y-slosh);ctx.quadraticCurveTo(0,y+1,14,y+slosh);
  ctx.lineTo(14,18);ctx.lineTo(-14,18);ctx.closePath();
  ctx.fillStyle='#197bdca8';ctx.fill();
  ctx.strokeStyle='#d9faff';ctx.lineWidth=1.3;ctx.stroke();
  ctx.restore();
  if (fill>.7) {
    ctx.fillStyle='#74e3ff';ctx.globalAlpha*=Math.min(1,(fill-.7)/.3);
    ctx.beginPath();ctx.ellipse(0,-13,14,2.6,0,0,Math.PI*2);ctx.fill();
  }
}

function departOnHorse(piece) {
  const {x,y}=piece.body.position;
  const dir=x<width/2 ? 1 : -1;
  (reactions.riders ??= []).push({x,y,dir,start:physics.timing.timestamp,
    duration:900+Math.abs((dir>0?width:0)-x)*.65});
  world.remove(piece);
}
function drawRiders(scaleY) {
  if (!reactions.riders?.length) return;
  const now=physics.timing.timestamp;
  reactions.riders=reactions.riders.filter(r=>now-r.start<r.duration);
  for (const r of reactions.riders) {
    const age=now-r.start, t=age/r.duration;
    const x=r.x+((r.dir>0?width+65:-65)-r.x)*t*(.35+.65*t);
    const y=r.y+(height-29*scaleY-r.y)*foodEase(age,0,350);
    const stride=Math.abs(Math.sin(age*.014));
    ctx.save();
    ctx.translate(x,y-stride*8*scaleY);
    ctx.scale(-r.dir,scaleY);
    if (age>350) {
      for(let i=0;i<4;i++){
        const u=(age/380+i*.25)%1;
        ctx.fillStyle='rgba(191,155,105,'+.4*(1-u)+')';
        ctx.beginPath();ctx.arc(18+38*u,21-12*u+stride*8,2+5*u,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.rotate(Math.sin(age*.028)*.08);
    stamp('rider',28);
    ctx.restore();
  }
}
function drawSurfaceSteam(now,scaleY){
  for(const {x,y,r,start,phase} of hydro.steam){
    const age=now-start;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,scaleY);
    const flame=r*(1-foodEase(age,0,190));
    if(flame>0){
      ctx.save();
      ctx.translate(0,-flame*.85);
      stamp('fire',flame);
      ctx.restore();
    }
    for(let i=0;i<6;i++){
      const t=(age-i*60)/950;
      if(t<=0||t>=1)continue;
      const spread=(i%2?1:-1)*(.2+.15*i);
      const dx=r*(spread*(.3+1.4*t)+.26*Math.sin(phase+i+6*t));
      const dy=-r*(.3+(reducedMotion.matches?1:4.2+i*.32)*t);
      const size=r*(.18+.64*t);
      const opacity=foodEase(t,0,.14)*(1-foodEase(t,.26,1));
      ctx.save();
      ctx.translate(dx,dy);
      stamp('cloud',size,size,opacity*.8);
      ctx.restore();
    }
    ctx.restore();
  }
}
function drawThermal(piece,t){
  const {reaction,kind,radius:r,body}=piece;
  const {rule,offset,fromSurface}=reaction;
  const steam=rule.effect==='steam';
  const pull=foodEase(t,0,.42),reveal=foodEase(t,.29,.82);
  const pulse=Math.sin(Math.PI*t);
  if(!fromSurface){
    ctx.save();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-r*.35*Math.sin(pull*Math.PI));
    stamp(rule.ingredient,reaction.foodRadius*(1-.58*pull),undefined,1-pull);
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(body.angle*(1-reveal));
  const size=r*(1+.12*pulse-.65*reveal);
  stamp(kind,size,size,1-reveal);
  ctx.restore();
  if(!reducedMotion.matches){
    ctx.save();
    ctx.globalAlpha*=pulse;
    for(let i=0;i<9;i++){
      const u=Math.max(0,(t-(i%3)*.09)/(1-(i%3)*.09));
      const x=(i%2?1:-1)*r*(.35+i*.17)*u;
      if(steam){
        weatherDot(x+r*.22*Math.sin(i+u*7),r*(.34-u*(2.1+i%4*.48)),r*(.14+.39*u),'#b5d7e6a6');
      }else{
        const y=r*(.2+3.1*u*u-1.9*u);
        weatherDot(x,y,r*(.07+.08*(i%3)),'#52baf4');
      }
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0,(steam?-1:1)*r*.42*pulse);
  const next=r*(reveal+.24*Math.sin(reveal*Math.PI));
  stamp(rule.result,next,next,reveal);
  ctx.restore();
}
function drawParticipant(piece,spriteScaleY=1,fit=1) {
  if(piece.flightOffset && piece.kind==='flyingMoney' && !piece.reaction)ctx.translate(0,piece.flightOffset/spriteScaleY);
  const { kind, radius, body, reaction } = piece;
  if(isFlutterKind(kind) && piece.born!==undefined){
    const age=physics.timing.timestamp-piece.born;
    ctx.globalAlpha*=1-foodEase(age,butterflyLifetime-480,butterflyLifetime);
    if(!reaction&&!piece.sleepRemaining){
      if(piece.pollination==='carrying'){
        ctx.shadowColor='#ffcc38';
        ctx.shadowBlur=12;
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4+(reducedMotion.matches?0:age*.002);
          weatherDot(Math.cos(a)*radius,Math.sin(a)*radius,2.3,'#ffcd47');
        }
      }
      ctx.rotate(body.angle);
      return drawButterfly(radius,age,kind);
    }
  }
  if(piece.sleepRemaining || reaction?.rule.effect==='sleep'){
    const t=reaction?foodEase(reaction.elapsed,0,reaction.rule.duration):foodEase(piece.sleepRemaining,0,520);
    const phase=physics.timing.timestamp/440+body.id;
    const breath=Math.sin(phase)*.035*t;
    const chick=art[kind].src===art.chick.src;
    ctx.save();
    ctx.rotate(body.angle*(1-t)+.12*t);
    ctx.scale(1+breath,1+breath);
    stamp(kind,radius,radius,chick?1-t:1);
    if(chick)stamp('sleep',radius,radius,t);
    ctx.restore();
    if(reaction){
      const {offset,foodRadius}=reaction;
      ctx.save();
      ctx.translate(offset.x*(1-t),offset.y*(1-t)-radius*Math.sin(t*Math.PI));
      stamp(reaction.rule.ingredient,foodRadius*(1-t));
      ctx.restore();
    }
    if(!chick){
      const side=body.position.x>width-radius*1.6?-1:1;
      ctx.translate(side*radius*.84,Math.max(radius*.4-body.position.y/spriteScaleY,-radius*(1+.16*Math.sin(phase))));
      stamp('zzz',radius*.44,radius*.44,t);
    }
    return;
  }
  if (kind==='🕳' && piece.hole)return drawHole(piece,spriteScaleY);
  if (kind==='🛸' && !reaction)return drawLabSaucer(piece,spriteScaleY);
  if (kind==='bucket') return drawBucket(piece);
  if (reaction?.rule===emergeRule) return drawEmergence(piece,spriteScaleY);
  if (kind==='puff') {
    const t = (piece.fade || 0)/450;
    ctx.translate(0,-28*t);
    stamp(kind,radius*(1+t),radius*(1+t),1-t);
    return;
  }
  if (kind==='flyingMoney' && !reaction && piece.airTime>5500 && !gameScreen.hidden) {
    const progress = (piece.airTime-5500)/1000;
    ctx.translate(0,-85*progress**3);
    ctx.globalAlpha *= 1-progress**3;
  }
  if (kind==='jar') {
    drawWeatherJar(piece);
    return;
  }
  if (kind==='dish') {
    const now = physics.timing.timestamp;
    const t = piece.drop ? Math.min(1,(now-piece.drop.start)/220) : 1;
    const signal = Math.min(1,(now-antenna.signal)/320);
    stamp(kind,radius*(1+.14*Math.sin(t*Math.PI)+.07*Math.sin(signal*Math.PI)));
    return;
  }
  const h = radius;
  if (!reaction) {
    if(kind==='🌳'&&piece.shakeAt!==undefined&&!reducedMotion.matches){
      const t=Math.min(1,(physics.timing.timestamp-piece.shakeAt)/480);
      ctx.translate(0,radius*.7);
      ctx.rotate(.16*Math.sin(t*4*Math.PI)*(1-t));
      ctx.translate(0,-radius*.7);
    }
    if(kind==='🫧' && piece.surfaceSince!==undefined){
      ctx.rotate(body.angle);
      return drawSurfaceBubble(radius,piece.surfaceSince);
    }
    if(piece.orbitGlow?.level && galaxyActive())return drawFullOrbit(piece);
    if (inLab() && gardenFlowers.has(kind) && piece.closed) {
      ctx.rotate(body.angle);
      stamp(kind,radius*.64,radius);
      return;
    }
    if (piece.meal) {
      const t = piece.meal.elapsed/380;
      drawSwallow(piece.meal.offset,(piece.direction===1 ? 1 : -1)*radius*.75,0,t,piece.meal);
      const scale = 1+piece.meal.growth*t/radius+.1*Math.sin(Math.PI*t);
      ctx.scale(scale,scale);
    }
    if (hydro && (isSmallFish(kind)||kind==='🐡'||kind==='🦈') && piece.direction===1) ctx.scale(-1,1);
    if (hydro && (kind==='kelp'||kind==='🌿') && body.position.y>reactions.water.mainPool.surface(body.position.x) && drag?.body!==body) {
      ctx.translate(0,radius);
      ctx.rotate(.16*Math.sin(physics.timing.timestamp/620+body.id));
      ctx.translate(0,-radius);
    } else if(kind!=='snowman')ctx.rotate(body.angle+(piece.sway || 0));
    if (piece.popElapsed !== undefined) {
      const t=piece.popElapsed/420;
      const food=kind==='popcorn' || kind==='roasted';
      const scale=food ? 1-.66*(1-t)**3*Math.cos(12*t) : 1-.48*Math.exp(-5*t)*Math.cos(11*t);
      ctx.scale(scale,scale);
    }
    if(kind==='🐛'||kind==='caterpillar'){
      if(piece.crawlRight)ctx.scale(-1,1);
      if(piece.appleFed)ctx.filter=appleTint;
    }
    stamp(piece.isSquare ? 'squareChick' : kind, radius, h);
    return;
  }
  const { rule, offset } = reaction;
  const t = Math.min(1, reaction.elapsed / rule.duration);
  const wave = Math.sin(Math.PI * t);
  const mix = Math.max(0, Math.min(1, (t - .32) / .58));
  const absorb = Math.max(0, 1 - t / .63);
  const effect = rule.effect;
  if(effect==='nibbleApple')return drawAppleMeal(piece,t,spriteScaleY);
  if(effect==='angerBurst')return drawAngerFuse(piece,spriteScaleY);
  if(effect==='cashLift'){
    const reveal=foodEase(t,.22,.72);
    ctx.rotate(body.angle*(1-reveal));
    stamp(kind,radius,radius,1-reveal);
    const size=radius*(.72+.28*reveal+.37*wave);
    stamp(rule.result,size,size,reveal);
    return;
  }
  if(reaction.fromSun)return drawSunlitPiece(piece,t);
  if(rule.thermal)return drawThermal(piece,t);
  if(effect==='snowCover'||effect==='snowGrow')return drawSnowCover(piece,t);
  if (effect==='fusion') return drawLabFusion(piece,t,spriteScaleY);
  if (effect==='freeze' || effect==='cool' || effect==='temper' || effect==='thaw') {
    const hot=effect==='temper', calm=effect==='cool'||effect==='thaw';
    const pull=foodEase(t,0,.47);
    const reveal=foodEase(t,.27,.74);
    const pulse=wave*pull;
    ctx.save();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)+(hot ? .55 : -.65)*radius*wave);
    const size=reaction.foodRadius*(1-.7*reveal);
    stamp(rule.ingredient,size,size,1-reveal);
    ctx.restore();
    ctx.save();
    if (hot) ctx.translate(0,-radius*.48*pulse);
    else if (calm) ctx.translate(0,3*pulse);
    else ctx.translate(3.4*pulse*Math.sin(t*74),0);
    ctx.rotate(body.angle);
    ctx.shadowColor=hot?'#ff692e':'#70cdff';
    ctx.shadowBlur=18*pulse;
    const r=radius*(1+(hot ? .28 : calm ? -.08 : .08)*pulse);
    stamp(kind,r,r,1-reveal);
    stamp(rule.result,r,r,reveal);
    ctx.restore();
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      ctx.save();
      if (hot || calm) ctx.translate((i-2)*radius*.54,-radius*(.4+t*(1.5+i%2*.55)));
      else ctx.translate(Math.cos(a)*radius*(.7+t),Math.sin(a)*radius*(.7+t));
      const fleck=radius*(hot ? .37 : .23)*pulse;
      stamp(hot?'fire':calm?'water':'snowflake',fleck,fleck,pulse);
      ctx.restore();
    }
    return;
  }
  if (effect==='mount') {
    const reveal=foodEase(t,.52,.91);
    const leap=foodEase(t,0,.72);
    ctx.save();
    ctx.rotate(body.angle);
    stamp('horse',radius,radius,1-reveal);
    ctx.restore();
    ctx.save();
    ctx.translate(offset.x*(1-leap),offset.y*(1-leap)-radius*(.65*leap+1.6*Math.sin(Math.PI*leap)));
    stamp(rule.ingredient,radius*(1-.58*leap),radius*(1-.58*leap),1-reveal);
    ctx.restore();
    if (body.position.x<width/2) ctx.scale(-1,1);
    stamp('rider',28,28,reveal);
    return;
  }
  if (effect==='drink') {
    const sip=Math.min(1,t/.78);
    const reveal=Math.max(0,(t-.7)/.3);
    ctx.rotate(body.angle);
    stamp(kind,radius,h,1-reveal);
    stamp(rule.result,radius,h,reveal);
    const local=Matter.Vector.rotate(offset,-body.angle);
    const side=local.x<0 ? -1 : 1;
    const approach=Math.min(1,sip*3);
    ctx.translate(local.x*(1-approach)+side*radius*.65*approach,
      local.y*(1-approach)+radius*.45*approach);
    ctx.rotate(-side*(1.05+.18*Math.sin(sip*16))*approach);
    if (sip<1) stamp('milk',reaction.foodRadius*(1-sip**3));
    return;
  }
  if (effect==='hatch' || effect==='fry') {
    const hatch=effect==='hatch';
    const reveal=Math.max(0,(t-.58)/.42);
    const jump=Math.sin(Math.PI*reveal);
    const approach=Math.min(1,t/.36);
    ctx.save();
    ctx.translate(offset.x*(1-approach),offset.y*(1-approach)+(hatch?-1:1)*radius*.72*approach);
    stamp(rule.ingredient,radius*.9,radius*.9,1-reveal);
    ctx.restore();
    ctx.translate(0,-radius*jump*(hatch ? .85 : .48));
    ctx.rotate(body.angle+(hatch ? .28*Math.sin(t*36)*wave : jump*.48));
    stamp(kind,radius,h,1-Math.min(1,reveal*4));
    const size=radius*(.55+.45*reveal+.42*jump);
    stamp(rule.result,size,size,Math.min(1,reveal*4));
    return;
  }
  if (effect==='scare') {
    const cat=kind==='cat'||kind==='heart_eyes_cat';
    ctx.translate((cat?5:3)*wave*Math.sin(t*36),-6*wave);
    ctx.scale(1+.28*wave,1+.28*wave);
    const reveal=cat ? foodEase(t,.06,.27) : mix;
    stamp(kind,radius,radius,1-reveal);
    stamp(rule.result,radius,radius,reveal);
    return;
  }
  if (effect==='possess') {
    const pull=foodEase(t,0,.55);
    const reveal=foodEase(t,.53,.82);
    const bounce=Math.sin(Math.PI*foodEase(t,.48,1));
    ctx.save();
    ctx.rotate(body.angle+.14*bounce*Math.sin(t*32));
    const size=radius*(1-.09*pull+.09*reveal+.24*bounce);
    stamp(kind,size);
    stamp(rule.result,size,size,reveal);
    ctx.restore();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-radius*1.65*Math.sin(Math.PI*pull));
    ctx.rotate(pull*Math.PI*.6);
    stamp('ghost',reaction.foodRadius*(1-pull));
    return;
  }
  if (effect==='haunt' && rule.ingredient==='moon') {
    const spread=foodEase(t,.38,1);
    const pull=foodEase(t,0,.44);
    stamp('ghost',radius*(1+.22*wave));
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(side*46*spread,-radius*.7*Math.sin(Math.PI*spread));
      const size=radius*spread;
      stamp('ghost',size,size,spread);
      ctx.restore();
    }
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-radius*wave);
    stamp('moon',reaction.foodRadius,reaction.foodRadius,1-spread);
    return;
  }
  if (effect==='bless' || (effect==='dispel' && rule.ingredient==='sun')) {
    const love=effect==='bless';
    const pull=foodEase(t,0,.48);
    const reveal=foodEase(t,.42,.84);
    ctx.save();
    ctx.translate(offset.x*(1-pull),offset.y*(1-pull)-radius*.86*wave);
    stamp(rule.ingredient,reaction.foodRadius*(1+.28*wave),reaction.foodRadius*(1+.28*wave),1-reveal);
    ctx.restore();
    ctx.shadowColor=love?'#ffafbd':'#ffca42';
    ctx.shadowBlur=24*wave;
    stamp(kind,radius,radius,1-reveal);
    const size=radius*(1+.24*wave);
    stamp(rule.result,size,size,reveal);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3+t;
      const distance=radius*(.7+1.45*pull);
      ctx.save();
      ctx.translate(distance*Math.cos(angle),distance*Math.sin(angle));
      stamp(love?'heart':'star',radius*.26*wave,radius*.26*wave,wave);
      ctx.restore();
    }
    return;
  }
  if (effect==='pumpkinBurst') {
    ctx.rotate(.2*wave*Math.sin(28*t));
    ctx.scale(1+.32*t,1+.32*t);
  }
  if (effect==='dispel') {
    ctx.fillStyle='rgba(255,212,74,'+wave*.52+')';
    ctx.beginPath();
    ctx.arc(0,0,radius*(1+wave),0,Math.PI*2);
    ctx.fill();
  }
  if (effect==='eat') {
    if(rule.group===breadGroup)return drawBreadBite(piece,t,spriteScaleY);
    const reveal = Math.min(1,Math.max(0,(t-.65)/.35));
    ctx.save();
    if(rule.ingredient==='chili' && !reducedMotion.matches){
      const flush=Math.sin(reveal*Math.PI);
      ctx.shadowColor='#ff5624';
      ctx.shadowBlur=flush*16;
      ctx.scale(1+.18*flush,1+.18*flush);
    }
    ctx.rotate(body.angle);
    stamp(kind,radius,h,1-reveal);
    stamp(rule.result,radius,h,reveal);
    ctx.restore();
    const mouthY = radius*.38;
    drawSwallow(offset,-Math.sin(body.angle)*mouthY,Math.cos(body.angle)*mouthY,Math.min(1,t/.75),reaction);
    return;
  }
  if (effect==='roast') {
    const size=radius*roastScale(t,radius);
    const shift=keepPuffInside(piece,size,spriteScaleY,fit);
    ctx.translate(shift.x,shift.y);
    ctx.save();
    ctx.rotate(body.angle);
    stamp(kind,size);
    ctx.restore();
    drawCookingFire(piece,t,size,shift);
    return;
  }
  if (effect==='grow') {
    const size=radius*mealScale(t,radius);
    const shift=keepPuffInside(piece,size,spriteScaleY,fit);
    ctx.save();
    ctx.translate(shift.x,shift.y);
    ctx.rotate(body.angle);
    stamp(kind,size);
    ctx.restore();
    // The original 36-unit chick artwork has its beak centered at (18,14).
    const mouthY = -size*4/18;
    drawMeal(piece,shift.x-Math.sin(body.angle)*mouthY,shift.y+Math.cos(body.angle)*mouthY,t);
    return;
  }

  // The ingredient starts at the point of contact, in world coordinates.
  ctx.save();
  ctx.translate(offset.x * absorb, offset.y * absorb);
  const pulse = effect === 'soothe' ? 1 + .25 * Math.sin(5 * Math.PI * t) : 1;
  if (!reaction.fromRain) stamp(rule.ingredient, 22 * absorb * pulse, 22 * absorb * pulse, Math.min(1, absorb * 2));
  ctx.restore();

  if (effect === 'dash' || effect === 'thrust') {
    const speed = Matter.Vector.magnitude(body.velocity);
    if (speed > 1) {
      ctx.save();
      ctx.rotate(Math.atan2(body.velocity.y, body.velocity.x));
      ctx.strokeStyle = effect === 'dash' ? '#edbb36' : '#f29856';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = wave;
      for (let i = -1; i <= 1; i++) {
        const length = 9 + 5 * Math.cos(t * 42 + i);
        ctx.beginPath(); ctx.moveTo(-radius, i * 6);
        ctx.lineTo(-radius - length, i * 6); ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (effect === 'chase') ctx.translate(offset.x * wave * .35, offset.y * wave * .35 - 4 * wave);
  ctx.rotate(body.angle);
  if (effect === 'break') ctx.translate(wave * Math.sin(t * 70) * 3, 0);
  if (effect === 'melt') {
    ctx.translate(0, h * .94 * t);
    ctx.scale(1 + .35 * t, 1 - .94 * t);
    stamp(kind, radius, h, 1 - t * t);
    return;
  }
  if (effect === 'unwrap') {
    const seam = -h * .30;
    ctx.save();
    ctx.beginPath(); ctx.rect(-radius, seam, 2 * radius, h - seam); ctx.clip();
    stamp(kind, radius, h, 1 - t ** 4);
    ctx.restore();
    ctx.translate(12 * mix, -20 * mix); ctx.rotate(.42 * mix);
    ctx.beginPath(); ctx.rect(-radius, -h, 2 * radius, h + seam); ctx.clip();
    stamp(kind, radius, h, 1 - t ** 3);
    return;
  }
  const next = rule.result || (effect === 'thrust' ? effect : null);
  const blend = effect === 'thrust' ? Math.min(mix, (1 - t) / .18) : mix;
  stamp(kind, radius, h, next ? 1 - blend : 1);
  if (!next) return;
  if (effect === 'bloom') {
    ctx.translate(0, h * .65 * (1 - mix)); ctx.rotate(-.3 * (1 - mix));
    ctx.scale(.35 + .65 * mix, .35 + .65 * mix);
  }
  if (effect === 'rainbow' || effect === 'brighten') {
    ctx.beginPath();
    if (effect === 'rainbow') ctx.rect(-radius, -h, radius * 2 * mix, h * 2);
    else ctx.rect(-radius, h - 2 * h * mix, radius * 2, h * 2 * mix);
    ctx.clip();
  }
  stamp(next, radius, h, blend);
}

function foodEase(t,start,end) {
  const u=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return u*u*(3-2*u);
}

// Animate the artwork only. The physics radius stays monotonic while feeding.
function mealScale(t,r) {
  const inhale=foodEase(t,.38,.56)-foodEase(t,.56,.7);
  const puff=foodEase(t,.62,.855)-foodEase(t,.855,.975);
  const settle=foodEase(t,.91,.97)-foodEase(t,.97,1);
  return 1+Math.min(1,65/r)*(1-r/(height/2))*(-.07*inhale+.18*puff-.035*settle);
}
function keepPuffInside(piece,size,scaleY,fit) {
  const {x,y}=piece.body.position;
  const extra=Math.max(0,size-piece.radius);
  const dx=Math.min(extra,Math.max(0,size-x/fit))-Math.min(extra,Math.max(0,size-(width-x)/fit));
  const dy=Math.min(extra,Math.max(0,size-y/(scaleY*fit)))-Math.min(extra,Math.max(0,size-(height-y)/(scaleY*fit)));
  return {x:dx,y:dy};
}
function roastScale(t,r) {
  const heat=foodEase(t,0,.19);
  const swell=foodEase(t,.19,.68);
  const tuck=foodEase(t,.68,.82);
  const pop=foodEase(t,.82,.985);
  const scale=1-.11*heat+.34*swell-.31*tuck+.52*pop;
  return Math.min(scale,height/(2*r));
}
function drawCookingFire(piece,t,size,shift,scaleX=1) {
  const {offset,foodRadius}=piece.reaction;
  const approach=foodEase(t,0,.36);
  const pulse=Math.sin(t*24)*.08*Math.sin(Math.PI*t);
  const flare=foodEase(t,.8,1);
  const r=foodRadius*(1-approach)+size*approach*(.56+pulse+.62*flare);
  ctx.save();
  ctx.translate((offset.x*scaleX-shift.x)*(1-approach),
    (offset.y-shift.y)*(1-approach)+size*.32*approach*(1-flare));
  ctx.rotate(.09*Math.sin(19*t)*approach);
  ctx.shadowColor='#ff9d32aa';
  ctx.shadowBlur=Math.min(32,r*.7)*approach;
  stamp('fire',r,r,1-.18*approach);
  ctx.restore();
}
function drawFoodBursts(scaleY) {
  if (!reactions.foodBursts?.length) return;
  const now=physics.timing.timestamp;
  reactions.foodBursts=reactions.foodBursts.filter(b=>now-b.start<380);
  for (const b of reactions.foodBursts) {
    const t=(now-b.start)/380;
    const reach=1-(1-t)**3;
    const radius=b.radius*(.55+.56*reach)+reach*55;
    ctx.save();
    ctx.translate(b.x,b.y);
    ctx.scale(1,scaleY);
    ctx.globalAlpha=(1-t)**2;
    ctx.strokeStyle='#ffbd47';
    ctx.lineWidth=5*(1-t);
    ctx.beginPath();ctx.arc(0,0,radius*.86,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<14;i++){
      ctx.rotate(Math.PI/7);
      ctx.strokeStyle=i%2?'#ff9c37':'#ffda66';
      ctx.lineCap='round';
      const x=radius*(i%2?1:.82);
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+12*(1-t),0);ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSquareChick(piece, spriteScaleY) {
  const {body, reaction, radius} = piece;
  const t = reaction ? Math.min(1,reaction.elapsed/reaction.rule.duration) : 1;
  const u = Math.max(0,Math.min(1,(t-.58)/.42));
  const spring = u===1 ? 1 : 1-Math.exp(-5*u)*Math.cos(9*u);
  const mix = piece.isSquare ? 1 : Math.min(1,2*u);
  const {x,y} = body.position;
  const side = radius*2;
  const room = Math.max(0,width*spriteScaleY-side);
  const meals = piece.extraMeals || 0;
  const roasting = reaction?.rule.effect==='roast';
  const next = piece.isSquare && reaction && !roasting ? Math.min(squareMealLimit,meals+1) : meals;
  const wide = side + room*(meals+(next-meals)*spring)/squareMealLimit;
  const squash = roasting ? 0 : .10*Math.sin(u*Math.PI*3)*Math.exp(-2*u)*(1-u);
  const heatScale=roasting ? roastScale(t,radius) : 1;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1/spriteScaleY,1);
  if (mix<1) {
    ctx.save();ctx.rotate(body.angle*(1-mix));
    stamp('chick',radius*(1+squash),radius*(1-squash),1-mix);
    ctx.restore();
  }
  const image = art.squareChick;
  if (mix>0 && image.naturalWidth) {
    // Allow for spring overshoot before painting. Keep a visible gap to the chamber.
    const inset = side*.007;
    const h = Math.min(side*(1-squash)*heatScale,height-2*inset);
    const w = Math.min(wide*(1+squash)*heatScale,width*spriteScaleY-2*inset);
    const centerX = Math.max(w/2+inset,Math.min(width*spriteScaleY-w/2-inset,x*spriteScaleY));
    const centerY = Math.max(h/2+inset,Math.min(height-h/2-inset,y));
    ctx.save();ctx.globalAlpha*=mix;
    ctx.translate(centerX-x*spriteScaleY,centerY-y);
    // Match the SVG body coordinates; extend the middle with one continuous contour.
    const unit=h/36;
    const coreWidth=Math.min(h,w);
    const bodyWidth=w-coreWidth/36;
    ctx.fillStyle='#FFCC4D';
    ctx.beginPath();
    ctx.roundRect(-bodyWidth/2,-h/2+.5*unit,bodyWidth,35*unit,4.2*unit);
    ctx.fill();
    ctx.drawImage(image,-coreWidth/2,-h/2,coreWidth,h);
    ctx.restore();
  }
  if (roasting) {
    drawCookingFire(piece,t,radius*Math.min(1,heatScale),{x:0,y:0},spriteScaleY);
  } else if (reaction) {
    const mouthY=-radius*4/18;
    const angle=piece.isSquare ? 0 : body.angle;
    drawMeal(piece,-Math.sin(angle)*mouthY,Math.cos(angle)*mouthY,t,spriteScaleY);
  }
  ctx.restore();
}
function updateGhostTimeouts() {
  const now=physics.timing.timestamp;
  if (reactions.hauntings?.length) {
    reactions.hauntings=reactions.hauntings.filter(h=>now-h.start<1450);
  }
  for (const ghost of pieces.values()) {
    if (ghost.kind!=='ghost') continue;
    if (ghost.body===drag?.body || ghost.reaction) {
      ghost.idleMs=0;
      continue;
    }
    ghost.idleMs=(ghost.idleMs||0)+step;
    if (ghost.idleMs<60000) continue;
    const targets=[...pieces.values()].filter(p=>p.kind!=='ghost' && p.kind!=='puff' &&
      p.body!==drag?.body && !p.reaction && !p.capture && !p.meal && !p.catch && !p.rod && !p.bait);
    const target=targets[Math.floor(Math.random()*targets.length)];
    const from={...ghost.body.position};
    const to=target ? {...target.body.position} : from;
    (reactions.hauntings??=[]).push({from,to,ghost,target,start:now,side:to.x<width/2 ? 1 : -1});
    // Remove both from physics together so no second ghost can claim the same body.
    world.remove(ghost);
    if (target) world.remove(target);
  }
}
function drawHauntings(scaleY) {
  for (const {from,to,ghost,target,start,side} of reactions.hauntings||[]) {
    const age=physics.timing.timestamp-start;
    const enter=foodEase(age,0,540);
    const launch=Math.max(0,Math.min(1,(age-720)/730));
    const windup=foodEase(age,510,720)-foodEase(age,720,865);
    const r=target?.radius||ghost.radius;
    ctx.save();
    if (target) {
      const y=to.y+windup*8-(to.y+2*r*scaleY+40)*launch*(1.38-.38*launch);
      ctx.translate(to.x+side*220*launch,y);
      ctx.scale(1,scaleY);
      ctx.rotate(side*(launch*5+windup*.22*Math.sin(age*.06)));
      const size=1-.18*windup+.22*Math.sin(Math.min(1,launch*3)*Math.PI);
      ctx.scale(size,size);
      ctx.shadowColor='#9264dc';ctx.shadowBlur=25*enter;
      if (target.isSquare) stamp('squareChick',r);
      else drawParticipant(target,scaleY);
      ctx.restore();
      ctx.save();
      ctx.translate(from.x+(to.x-from.x)*enter,from.y+(to.y-from.y)*enter-65*Math.sin(Math.PI*enter));
      ctx.scale(1,scaleY);
      ctx.rotate(side*enter*2);
      stamp('ghost',ghost.radius*(1-enter));
    } else {
      const u=age/1450;
      ctx.translate(from.x+35*Math.sin(u*8),from.y-(from.y+r*scaleY)*u*u);
      ctx.scale(1,scaleY);
      stamp('ghost',r,r,1-u*u);
    }
    ctx.restore();
  }
}
function draw() {
  const rect = canvas.getBoundingClientRect();
  const spriteScaleY = rect.height > 0 ? (rect.width / width) / (rect.height / height) : 1;
  ctx.clearRect(0,0,width,height);
  const entering=oceanGame && oceanGame.entry<1;
  if(oceanGame && !entering && oceanOpacity()===1){
    drawOceanGame(spriteScaleY);
    return;
  }
  ctx.save();
  if(!gameScreen.hidden)shakeAngerScene(physics.timing.timestamp);
  drawGalaxy(spriteScaleY);
  if (!gameScreen.hidden) drawWeather(spriteScaleY);
  const entry=entering?oceanGame.entry:0;
  ctx.save();
  if(entering)driftOceanLayer(entry);
  if (hasLab(3) && !gameScreen.hidden)drawSurfaceWhales(spriteScaleY);
  if (inLab() && !gameScreen.hidden) drawLab();
  if (antenna && !gameScreen.hidden) drawSpace(spriteScaleY);
  ctx.restore();
  drawPoolWater(reactions.water.mainPool,physics.timing.timestamp);
  if(entering)drawDiveWater(diveEntryDuration*entry,entry);
  ctx.save();
  if(entering)driftOceanLayer(entry);
  if(hasLab(3) && hydro && !gameScreen.hidden)drawSeaEffects(physics.timing.timestamp,spriteScaleY);
  for(const d of reactions.water.droplets){
    if (d.volume>100) {
      ctx.save();
      ctx.lineCap='round';ctx.lineWidth=4.6;ctx.strokeStyle='#42b6eecc';
      ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-d.vx*step,d.y-d.vy*step);ctx.stroke();
      ctx.restore();
      continue;
    }
    ctx.fillStyle='#a5eaff';ctx.beginPath();ctx.arc(d.x,d.y,2,0,Math.PI*2);ctx.fill();
  }
  if (hydro && !pausePanel.open) {
    drawSurfaceSteam(physics.timing.timestamp,spriteScaleY);
    drawFishingLines(spriteScaleY);
  }
  if (!gameScreen.hidden && !pausePanel.open)drawCometTrails(physics.timing.timestamp,spriteScaleY);
  if (!gameScreen.hidden) drawFoodBursts(spriteScaleY);
  ctx.restore();
  for(const p of piecesBackToFront()){
    if(p.vortex && !gameScreen.hidden)continue;
    if (drag?.body === p.body && !preview.hidden) continue;
    ctx.save();
    if(entering)driftOutOfOcean(p,entry,spriteScaleY);
    if (!gameScreen.hidden && (p.isSquare || p.reaction?.becomeSquare)) {
      drawSquareChick(p,spriteScaleY);
      ctx.restore();
      continue;
    }
    ctx.translate(p.body.position.x,p.body.position.y);
    // Keep sprite axes equally scaled on screen before applying rotation or reaction poses.
    const previewZoom = gameScreen.hidden ? Math.min(3,width*.18/(2*p.radius)) : 1;
    const fullHeight = p.kind==='chick' && !p.isSquare && !gameScreen.hidden
      ? Math.max(0,(p.radius-22)/(height/2-22)) : 0;
    const fit = 1 + (1/spriteScaleY-1)*fullHeight;
    ctx.scale(previewZoom*fit, spriteScaleY*previewZoom*fit);
    if (drag?.body === p.body) {
      ctx.shadowColor = '#62523955';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = 4;
    }
    drawParticipant(p,spriteScaleY,fit);
    ctx.restore();
  }
  if(entering)driftOceanLayer(entry);
  if (hydro && !gameScreen.hidden) drawFlyingFish(spriteScaleY);
  if (hydro && !gameScreen.hidden && !pausePanel.open)drawPoolIce(physics.timing.timestamp);
  if (!gameScreen.hidden) drawRiders(spriteScaleY);
  if (!gameScreen.hidden) drawSaucerExits(spriteScaleY);
  if (!gameScreen.hidden) drawHauntings(spriteScaleY);
  if (!gameScreen.hidden) drawWeightlessness(physics.timing.timestamp,spriteScaleY);
  if (!gameScreen.hidden) drawBlossomRain(physics.timing.timestamp,spriteScaleY);
  if (!gameScreen.hidden) drawAngerWaves(physics.timing.timestamp,spriteScaleY);
  ctx.restore();
  if(entering)drawDiveHeart(oceanGame,spriteScaleY);
  else if(oceanGame)drawOceanGame(spriteScaleY);
  else if(!gameScreen.hidden && reactions.pendingDrops?.length){
    // Preview the next few results, without covering the centre of the scene.
    const next=reactions.pendingDrops.slice(0,4);
    ctx.save();
    ctx.translate(width-34,32*spriteScaleY);
    ctx.scale(1,spriteScaleY);
    ctx.fillStyle='#faf7eef2';
    ctx.strokeStyle='#d7c6a5';
    ctx.beginPath();
    ctx.roundRect(-22-(next.length-1)*24,-20,44+(next.length-1)*24,40,20);
    ctx.fill();ctx.stroke();
    for(const item of next){
      stamp(item.kind,14);
      ctx.translate(-24,0);
    }
    ctx.restore();
  }
}
let previous=performance.now(), accumulated=0;
const step=1000/60;
const pausePanel = document.querySelector('#pause-panel');
const drift = new Map();
function startDrift() {
  releaseDrag();
  for (const piece of pieces.values()) {
    if (piece.vortex || piece.hole || piece.isSquare || piece.kind==='dish' || piece.ascent) continue;
    drift.set(piece, { speed: 1.1 + Math.random() * 2, rise: 0 });
  }
}
document.querySelector('.pause-trigger').addEventListener('click', () => {
  if(oceanGame)releaseOceanKeys();
  else startDrift();
  pausePanel.showModal();
});
function floatPieces() {
  for (const [piece, motion] of drift) {
    const body = piece.body;
    motion.rise += (motion.speed - motion.rise) * .045;
    Body.translate(body, { x: 0, y: -motion.rise });
    if (body.bounds.max.y < 0) {
      Body.translate(body, { x: 0, y: height - body.bounds.min.y });
    }
  }
}
function endDrift() {
  for (const piece of drift.keys()) {
    const body = piece.body;
    const dy = Math.max(-body.bounds.min.y, Math.min(0, height - body.bounds.max.y));
    Body.translate(body, { x: 0, y: dy });
    Body.setVelocity(body, { x: 0, y: 0 });
  }
  drift.clear();
}
function resumePlay() {
  reactions.cometTrails?.clear();
  endDrift();
  pausePanel.close();
}
document.querySelector('#resume').addEventListener('click', resumePlay);
pausePanel.addEventListener('cancel', event => {
  event.preventDefault();
  resumePlay();
});
let readingGuide=false;
function frame(now){
  // Skip both simulation and rendering. Recipes, water, weather and the
  // minigame resume on the same frame even after a backgrounded tab.
  if(atlas.open || reserve.open){
    readingGuide=true;
    previous=now;
    requestAnimationFrame(frame);
    return;
  }
  if(readingGuide){previous=now;readingGuide=false}
  if (refreshMotion) refreshMotion.tick(now-refreshMotion.started);
  accumulated+=Math.min(75,now-previous);previous=now;
  while(accumulated>=step){
    accumulated-=step;
    if(oceanGame){
      if(!pausePanel.open && !gameScreen.hidden && !switchingMode)stepOceanGame(step/1000);
      continue;
    }
    if (pausePanel.open || gameScreen.hidden) {
      if (!gameScreen.hidden || !reducedMotion.matches) floatPieces();
      continue;
    }
    moveDraggedBody();
    applyWeightlessness(physics.timing.timestamp);
    Engine.update(physics,step);
    updateGhostTimeouts();
    if (inLab()) stepLab(physics.timing.timestamp);
    updateWeather(step);
    if (antenna) updateSpace(physics.timing.timestamp);
    reactions.water.step(step,0);
    if (hydro) updateHydrology(physics.timing.timestamp);
    for(const p of pieces.values()){
      if(p.vortex)continue;
      if(p.reaction?.rule.result==='🕳' && !p.hole)pinHole(p);
      if(p.kind==='🕳')continue;
      if (p.kind==='rider') { departOnHorse(p); continue; }
      const rain=reactions.weather?.scene;
      const seed=reactionKind(p.kind)==='seedling';
      const bud=reactionKind(p.kind)==='tulip';
      if ((seed || (bud&&!p.reactionCounts?.elongate)) && !p.reaction && !p.cooldown &&
          !(drag?.body===p.body && !preview.hidden)) {
        const {x,y}=p.body.position;
        const raining=rain?.kind==='rain_cloud';
        const hit=raining && !rain.hits.has(p.body.id) && rain.age>250+p.body.id%11*85;
        if (hit || (seed && !hydro?.ice?.solid && hasStandingWater() && y+p.radius>=waterline(reactions.water.mainPool,x,physics.timing.timestamp))) {
          const rule=sceneRecipe(p.kind,hit?'rain_cloud':'water');
          if (rule) {
            if(raining) rain.hits.add(p.body.id);
            const wet=raining ? rain.germinationWater?.get(p.body.id) : undefined;
            p.reaction={rule:seedRecipe(rule,wet),elapsed:0,fromRain:true,foodRadius:22,offset:{x:0,y:-44}};
          }
        }
      }
      if (p.popElapsed !== undefined) {
        p.popElapsed += step;
        if (p.popElapsed>=420) delete p.popElapsed;
      }
      const active = p.reaction;
      if (active?.rule===emergeRule && !active.shell && active.elapsed+step>=150) {
        active.shell={...p.body.position,angle:p.body.angle};
        if (!p.body.isStatic) Body.setVelocity(p.body,{x:p.body.velocity.x,y:-5.6});
      }
      if(active?.rule.group===emotionGroup||active?.rule.ingredient==='💐'||active?.rule.ingredient==='chili'||
        (active?.fromSun && active.rule.result==='happy' && hasLab(emotionGroup))||
        (active?.rule.group===breadGroup&&active.rule.effect==='eat')||active?.rule.relief)resizeEmotion(p,active,step);
      const meltPool=hydro && active?.rule.effect==='melt' ? reactions.water.mainPool : null;
      const beforeMelt=meltPool && meltPool.volume+meltPool.incoming;
      reactions.advance(p,step,active?.rule.ingredient==='💢'?0:350,world,false);
      if (active && !p.reaction) {
        markMixResult(p);
        const rule = active.rule;
        if(rule.effect==='cashLift' && p.body!==drag?.body){
          p.castFlight={...p.body.position,radius:p.radius,side:p.heading,start:physics.timing.timestamp};
        }else{
          delete p.castFlight;
          delete p.flightOffset;
        }
        if(rule.restoreSnow && rain?.kind==='snowfall')rain.hits.add(p.body.id);
        if(rule.thermal){
          delete p.floorHit;
          if(!hydro && isWaterDrop(p.kind))startWater();
          if(rule.effect==='steam' && !p.body.isStatic){
            Body.setVelocity(p.body,{x:p.body.velocity.x*.25,y:-7});
          }
        }
        if (rule.effect==='fusion') finishLabReaction(p,rule);
        if (rule.effect==='nibbleApple'){
          p.appleFed=true;
          Body.setAngle(p.body,0);
          Body.setAngularVelocity(p.body,0);
        }
        if (rule.effect==='angerBurst') burstAnger(p,physics.timing.timestamp,active);
        if (rule.effect==='bless' && drag?.body!==p.body) {
          p.ascent={mask:p.body.collisionFilter.mask,elapsed:0};
          p.body.collisionFilter.mask=0;
          Body.setAngle(p.body,0);
          Body.setStatic(p.body,true);
        }
        // Unwrapping appends the actual randomly drawn gift to the world.
        const result = rule.effect === 'unwrap' ? Array.from(pieces.values()).pop().kind :
          (rule.effect==='dash' ? rule.actor : stateResults[rule.effect]?.[0] || rule.result || p.kind);
        if (rule.weather && result==='blast') detonateWeather(p);
        announceReaction(rule,active.chiliDrop?'chili':result,active.flowers?.map(f=>f.kind));
        if (p.kind==='rider') departOnHorse(p);
      }
      if (!pieces.has(p.body.id)) continue;
      if (p.ascent) {
        p.ascent.elapsed+=step;
        const speed=55+92*foodEase(p.ascent.elapsed,0,620);
        Body.translate(p.body,{x:0,y:-speed*step/1000});
        if (p.body.position.y < -p.radius) world.remove(p);
        continue;
      }
      const held = p.body===drag?.body;
      if (!held && !p.reaction && p.kind==='ghost' && !(p.popElapsed<200)) {
        const phase = physics.timing.timestamp/680+p.body.id;
        const {x,y} = p.body.position;
        if (!p.heading || x<32 || x>width-32) p.heading=x<width/2 ? 1 : -1;
        const target = height*(.57+.39*Math.sin(phase));
        Body.setVelocity(p.body,{x:p.heading*1.7,y:Math.max(-4,Math.min(4,(target-y)*.052))-.28});
        Body.setAngle(p.body,.16*Math.sin(phase*2));
        Body.setAngularVelocity(p.body,0);
      }
      if (active?.rule.effect==='haunt' && !p.reaction) {
        for (const side of [-1,1]) {
          const {x,y} = p.body.position;
          deliverProduct('ghost',()=>{
            const spirit=world.spawn(Math.max(23,Math.min(width-23,x+side*46)),y,'ghost');
            if(spirit)spirit.heading=side;
          });
        }
      }
      if (p.kind==='puff') {
        p.fade = (p.fade || 0)+step;
        if (p.fade>=450) {
          world.remove(p);
          continue;
        }
      }
      if (meltPool && !p.reaction) {
        const total=meltPool.volume+meltPool.incoming;
        hydro.target = Math.min(hydro.capacity,hydro.flood ? hydro.target+total-beforeMelt : Math.max(hydro.target,total));
        hydro.drainAt = physics.timing.timestamp+60000;
      }
      if (hydro?.ice?.solid) {
        supportOnIce(p,hydro.ice);
      } else if (hydro) {
        const now = physics.timing.timestamp;
        const floats = !p.rod && (inLab() ? labFloats(p.kind) : p.kind!=='fish' && p.kind!=='kelp');
        const surface = waterline(reactions.water.mainPool,p.body.position.x,now);
        if ((isSmallFish(p.kind)||p.kind==='🐡') && !held && !p.reaction && !p.sleepRemaining) swim(p,now,surface);
        if (p.kind==='bucket') {
          const water=reactions.water;
          const before=water.carried.get(p)||0;
          if (held && (!preview.hidden || drag.overBin)) {
            // Off canvas, the clamped physics body must never scoop from the left wall.
            const pouring=!!drag.overBin && before>0;
            bin.classList.toggle('pouring',pouring);
            preview.classList.toggle('tipping',pouring);
            if (pouring) water.carried.set(p,Math.max(0,before-step*water.bucketCapacity/900));
            continue;
          }
          if (held) {
            bin.classList.remove('pouring');
            preview.classList.remove('tipping');
            if (!drag.rotated) Body.setAngle(p.body,Math.atan2(Math.sin(p.body.angle),Math.cos(p.body.angle))*.86);
          }
          water.interact(p,step,held,1,floats,surface);
          const transfer=before-(water.carried.get(p)||0);
          hydro.target=Math.max(0,Math.min(hydro.capacity,hydro.target+transfer));
          if (transfer>0) hydro.drainAt=now+60000;
        } else reactions.water.interact(p,step,held,1,floats,surface);
      } else reactions.water.interact(p,step,held,1);
      if(p.kind==='snowman'){
        Body.setAngularVelocity(p.body,0);
        Body.setAngle(p.body,0);
      }
    }
    releasePendingDrops();
    if (!regular || hasTheme('hydro')) updateFishing(physics.timing.timestamp);
    if (!regular || hasTheme('money') || hasTheme('hydro')) updateMoney(physics.timing.timestamp);
    if(galaxyActive())updateOrbitFeedback(physics.timing.timestamp);
    if(oceanChallengeEnabled() && hydro)checkOceanGame(physics.timing.timestamp);
  }
  draw();requestAnimationFrame(frame);
}
const modeScreen = document.querySelector('.mode-screen');
const gameScreen = document.querySelector('.game-screen');
const randomButton = document.querySelector('.random-mode');
const backButton = document.querySelector('.mode-back');
const miniChamber = randomButton.querySelector('.mini-chamber');
const playChamber = canvas.parentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// The preview and the game share the canvas and its physics bodies.
const station = document.querySelector('.station');
const choices = document.querySelector('.choices');
const choose = document.querySelector('#choose');
function selectTheme() {
  activeThemes.clear();
  activeLabs.clear();
  draft.clear();
  renderDraft();
  modulePreview.hidden=true;
  station.classList.remove('lab-play');
  hydro = null;
  antenna = null;
  slots = [...regularSlots];
  refreshSlots.forEach(refresh=>refresh());
  choices.hidden = false;
  station.classList.add('selecting');
  choose.focus({preventScroll:true});
}
function beginTheme() {
  choices.hidden = true;
  station.classList.remove('selecting');
  document.querySelector('nav button').focus({preventScroll:true});
}
function choicePosition(button) {
  const icon = button.querySelector('img').getBoundingClientRect();
  const start = pointerPosition({clientX:icon.left+icon.width/2,clientY:icon.top+icon.height/2});
  return {...start,radius:icon.width*width/canvas.getBoundingClientRect().width/2};
}
const modulePreview=document.querySelector('.module-preview');
const labButtons=labGroups.map((group,index)=>{
  const button=document.createElement('button');
  button.setAttribute('aria-label','选择'+group.name);
  button.append(atlasIcon(group.icon,''));
  document.querySelector('#lab-choices').append(button);
  return button;
});
const activeThemes=new Set(), draft=new Set();
const hasTheme=flag=>!regular || activeThemes.has(flag);
const startMix=document.querySelector('.mix-controls button');
const mixSlots=document.querySelector('.mix-controls span');
function renderDraft(){
  for(const item of themeList){
    const picked=draft.has(item);
    item.button.setAttribute('aria-pressed',String(picked));
    item.button.disabled=draft.size>=3 && !picked;
  }
  const picked=[...draft];
  mixSlots.replaceChildren(...Array.from({length:3},(_,i)=>{
    const cell=document.createElement('i');
    if(picked[i])cell.append(atlasIcon(picked[i].icon,''));
    return cell;
  }));
  startMix.disabled=!draft.size;
}
function startSelected(){
  if(!draft.size || choices.hidden)return;
  const picked=[...draft];
  const items=new Map();
  for(const item of picked){
    if(item.lab!==undefined)activeLabs.add(item.lab);
    else activeThemes.add(item.flag);
    for(const kind of item.inputs){
      const key=art[kind].src;
      if(!items.has(key)||!labSymbols.has(kind))items.set(key,kind);
    }
  }
  if(inLab()||hasTheme('hydro')||hasTheme('weather'))startWater();
  if(hasTheme('space'))antenna={dish:null,flight:null};
  const all=[...items.values()];
  if(picked.length===1 && picked[0].lab!==undefined){
    trayPages=labGroups[picked[0].lab].trays.map(page=>[...page]);
  }else{
    const count=all.length<=11?1:Math.ceil(all.length/9);
    const size=Math.ceil(all.length/count);
    trayPages=Array.from({length:count},(_,i)=>all.slice(i*size,(i+1)*size));
  }
  changeLabTray(0);
  for(const item of picked){
    const {x,y,radius}=choicePosition(item.button);
    if(item.flag==='space')placeDish(x,y,radius);
    else world.spawn(x,y,items.get(art[item.starter].src)||item.starter,item.lab===undefined?radius:22);
  }
  modulePreview.hidden=true;
  beginTheme();
}
startMix.addEventListener('click',startSelected);
document.querySelector('.clear-trigger').addEventListener('click', () => { if (regular) selectTheme(); });
miniChamber.prepend(canvas);
startRandomThemes();
const openingPool=openingKinds.slice();
for (const [x, y] of [[.17,.18],[.71,.30],[.36,.52],[.83,.68],[.21,.85]]) {
  world.spawn(x*width,y*height,openingPool.splice(Math.floor(Math.random()*openingPool.length),1)[0]);
}
dealRandomTray();
startDrift();
requestAnimationFrame(frame);
const regularButton = document.querySelector('.regular-mode');
let randomSession;
function changeSession(toRegular) {
  closeOceanGame();
  station.classList.remove('lab-play');
  releaseDrag();
  drift.clear();
  if (toRegular) {
    randomSession = { physics, pieces, slots, reactions, hydro, antenna };
    hydro = null;
    antenna = null;
    physics = createArena();
    pieces = new Map();
    slots = [...regularSlots];
    reactions = new ReactionEngine();
  } else {
    ({ physics, pieces, slots, reactions, hydro, antenna } = randomSession);
    randomSession = null;
  }
  regular = toRegular;
  station.classList.toggle('regular-play',regular);
  refreshSlots.forEach(refresh => refresh());
  reactionFeed.replaceChildren();
  for (const row of atlasList.children) row.hidden = regular && row.dataset.regular !== 'yes';
}

let switchingMode = false;
let pendingClick;
let refreshMotion;
function rollOpening() {
  if (switchingMode || refreshMotion || !gameScreen.hidden) return;
  const old = [...pieces.values()].map(piece=>({piece,y:piece.body.position.y}));
  const pool = [...openingKinds];
  const count = 3+Math.floor(Math.random()*3);
  const arrivals = Array.from({length:count},(_,i)=>({
    kind:pool.splice(Math.floor(Math.random()*pool.length),1)[0],
    x:width*(.18+(i%2)*.61+(Math.random()-.5)*.10),
    y:height*(.15+i*.16)
  }));
  const rect = canvas.getBoundingClientRect();
  // Account for the preview magnification when moving a sprite completely offscreen.
  const margin = Math.max(24,width*.18*rect.width/width*height/rect.height);
  drift.clear();
  if (!reducedMotion.matches) {
    randomButton.querySelector('.mini-machine').animate(
      [0,-8,7,-4,2,-.8,0].map(angle=>({transform:'rotate('+angle+'deg)',transformOrigin:'50% 75%',easing:'ease-in-out'})),
      {duration:440});
  }
  let finish;
  const done = new Promise(resolve=>{finish=resolve;});
  refreshMotion = {done, tick(elapsed) {
    const now = reducedMotion.matches ? 3000 : elapsed;
    for(const entry of old) {
      if(!pieces.has(entry.piece.body.id)) continue;
      const y = entry.y - height*(now/1650+(now/1150)**2);
      Body.setPosition(entry.piece.body,{x:entry.piece.body.position.x,y});
      if(y < -margin) world.remove(entry.piece);
    }
    for(const [i,item] of arrivals.entries()) {
      const t=Math.min(1,(now-610-i*90)/950);
      if(t<0 || (!item.piece && pieces.size>=pieceLimit)) continue;
      if(!item.piece) item.piece=world.spawn(item.x,height+margin,item.kind);
      if(!item.piece)continue;
      const y=item.y+(height+margin-item.y)*(1-t)**2;
      Body.setPosition(item.piece.body,{x:item.x,y});
    }
    if(now>=1560+(count-1)*90 && arrivals.every(item=>item.piece) && old.every(e=>!pieces.has(e.piece.body.id))) {
      reactions=new ReactionEngine();
      startRandomThemes();
      dealRandomTray();
      reactionFeed.replaceChildren();
      startDrift();
      refreshMotion=null;
      finish();
    }
  }, started:performance.now()};
}
async function switchMode(enter, normal = regular) {
  if (switchingMode || gameScreen.hidden !== enter) return;
  clearTimeout(pendingClick);
  pendingClick = undefined;
  switchingMode = true;
  const button = normal ? regularButton : randomButton;
  const icon = button.querySelector('svg');
  const animated = document.startViewTransition && !reducedMotion.matches;
  if (normal && animated) station.classList.add('regular-transition');
  button.classList.add('transition-source');
  const swap = () => {
    modeScreen.hidden = enter;
    gameScreen.hidden = !enter;
    if (enter) {
      playChamber.prepend(canvas);
      if (normal) {
        changeSession(true);
        selectTheme();
      } else {
        endDrift();
        backButton.focus({preventScroll:true});
      }
    } else {
      if (normal) {
        changeSession(false);
        station.classList.remove('selecting');
        choices.hidden = true;
      }
      miniChamber.prepend(canvas);
      startDrift();
      button.focus({preventScroll:true});
    }
    draw();
  };
  let fade;
  let contentFades = [];
  try {
    if (refreshMotion) await refreshMotion.done;
    if (animated) {
      if (enter) {
        fade = icon.animate([{opacity:1},{opacity:0}],{duration:100,fill:'forwards'});
        await fade.finished;
      } else {
        // Keep pictures out of the shell snapshots as their aspect ratio changes.
        const layers = [canvas,station.querySelector('.tray-row'),reactionFeed,choices];
        contentFades = layers.filter(layer=>!layer.hidden).map(layer=>
          layer.animate([{opacity:getComputedStyle(layer).opacity},{opacity:0}],{duration:110,fill:'forwards'}));
        await Promise.all(contentFades.map(animation=>animation.finished));
      }
      icon.style.visibility = 'hidden';
      await document.startViewTransition(swap).finished;
    } else swap();
  } finally {
    station.classList.remove('regular-transition');
    if (normal && enter && animated && !choices.hidden) {
      choices.animate([{opacity:0},{opacity:1}], { duration:160, easing:'ease-out' });
    }
    fade?.cancel();
    for (const animation of contentFades) animation.cancel();
    if (!enter && animated) canvas.animate([{opacity:0},{opacity:1}],180);
    icon.style.visibility = '';
    if (!enter && animated) icon.animate([{opacity:0},{opacity:1}],160);
    button.classList.remove('transition-source');
    switchingMode = false;
  }
}
regularButton.addEventListener('click', () => switchMode(true,true));
randomButton.addEventListener('click', event => {
  if (switchingMode) return;
  if (event.detail === 0 || pendingClick !== undefined) {
    clearTimeout(pendingClick);
    pendingClick = undefined;
    rollOpening();
    return;
  }
  pendingClick=setTimeout(()=>{
    pendingClick=undefined;
    switchMode(true,false);
  },320);
});
randomButton.addEventListener('keydown',event=>{
  if(event.key==='Enter'){
    event.preventDefault();
    if(!event.repeat) switchMode(true,false);
  }
});
backButton.addEventListener('click', () => switchMode(false));
const atlas = document.querySelector('#atlas');
const atlasList = atlas.querySelector('.atlas-list');
const stateResults = {
  grow: ['chick', '小鸡长大'], sleep: ['zzz', '入睡'],
  elongate: ['tulip', '花茎长高'],
  melt: ['water', '融成积水'], thrust: ['thrust', '蜗牛升空'],
  unwrap: [null, '随机表情']
};
function atlasIcon(kind, label) {
  const image = document.createElement('img');
  image.src = art[kind].src;
  image.alt = label;
  return image;
}
function restoreFaceIcon(){
  const icon=formulaMark('M5 8a9 9 0 1 1-1 6M5 3v5h5M10 11v1m5-1v1m-6 3q3.5 4 7 0');
  icon.style.color='#b88122';
  return icon;
}
function saucerIcon(source){
  const icon=document.createElement('span');
  icon.className='saucer-source';
  icon.append(atlasIcon('ufo','飞碟'),atlasIcon(source,source==='dish'?'天线召唤':'外星人合成'));
  return icon;
}
function formulaMark(pathData) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',pathData);
  path.setAttribute('fill','none');
  path.setAttribute('stroke','currentColor');
  path.setAttribute('stroke-width','2');
  path.setAttribute('stroke-linecap','round');
  path.setAttribute('stroke-linejoin','round');
  svg.append(path);
  return svg;
}
const jarRules = Object.keys(weatherTypes).map(ingredient=>({
  actor:'jar',ingredient,result:'jar_'+ingredient,name:'收集天气'
}));
const previewThemes=[
  ['#choose','regular',regularSlots,[]],
  ['#choose-dish','space',spaceSlots,['ufo',...Object.values(soloResults).flat()]],
  ['#choose-hydro','hydro',hydroSlots,[]],
  ['#choose-weather','weather',weatherSlots,[]],
  ['#choose-ghost','ghost',ghostSlots,[]],
  ['#choose-money','money',moneySlots,[]]
];
const themeList=[
  ...previewThemes.map(([id,flag,inputs])=>({button:document.querySelector(id),flag,inputs,icon:inputs[0],starter:inputs[0]})),
  ...labGroups.map((g,lab)=>({button:labButtons[lab],lab,inputs:[...g.trays.join('')],icon:g.icon,starter:g.starter||[...g.trays[0]][0]}))
];
for(const item of themeList)item.button.addEventListener('click',()=>{
  if(draft.has(item))draft.delete(item);
  else if(draft.size<3)draft.add(item);
  renderDraft();
});
const atlasFaces=new Map();
const creatorFormulas=[];
const giftGuide=[...new Map([...bouquetGifts.values()].map(rule=>[art[rule.actor].src,rule])).values()];
const chiliGuide=[...new Map([...chiliMeals.values()].map(rule=>[art[rule.actor].src,rule])).values()];
const atlasRules=[...modules['reactions/ReactionRules'].reactionRules,...extraSleepRules,emergeRule,treeTapRule,...pollenRules,pollinateRule,fishMeal,wormMeal,catchDollar,catchBag,...jarRules,...ghostRules,...labRules,...snowFaceRules.values(),snowPackRule,...sunshineRules.values()];
// Intermediate faces can themselves be fed in the same theme.
function themeKinds(inputs){
  const kinds=new Set(inputs);
  let size;
  do{
    size=kinds.size;
    for(const rule of atlasRules){
      if(rule.result && rule.effect!=='thaw' && kinds.has(rule.actor) && kinds.has(rule.ingredient))kinds.add(rule.result);
    }
  }while(kinds.size!==size);
  return kinds;
}
const ghostKinds=themeKinds(ghostSlots);
const chickKinds=themeKinds(regularSlots);
const waterKinds=new Set([...hydroSlots,'heart_eyes_cat','fishCake']);
const tropicalMixedRules=[
  {...findRecipe('cat','fish'),ingredient:'🐠',group:3},
  {...findRecipe('fish','fire'),actor:'🐠',group:3}
];
for (const rule of [...atlasRules,angerRelayRule,heatRelayRule,...tropicalMixedRules,...giftGuide,...chiliGuide]) {
  // Show one formula even when both the water and lab trays are selected.
  if(rule.sharedLab!==undefined && rule.group!==undefined)continue;
  const [kind, label] = rule.effect==='thaw' ? [null,'冻僵前的表情'] :
    rule.effect==='dash' ? [rule.actor,rule.name] :
    stateResults[rule.effect] || [rule.result, artwork[rule.result][0]];
  const row = document.createElement('li');
  if(rule.ingredient==='💐')row.dataset.bouquet='gift';
  if(rule.ingredient==='chili')row.dataset.spicy='meal';
  if(rule.relief)row.dataset.relief=rule.ingredient;
  if(rule.effect==='sleep') row.dataset.sleeper=rule.actor;
  if (ghostRules.includes(rule)) row.dataset.ghostOnly='yes';
  if (rule.group!==undefined) row.dataset.lab=String(rule.group);
  if (rule.sharedLab!==undefined) row.dataset.sharedLab=String(rule.sharedLab);
  if (tropicalMixedRules.includes(rule))row.dataset.oceanHydro='yes';
  if (rule.effect==='mount' && spaceSlots.includes(rule.ingredient)) row.dataset.space='yes';
  if (rule.actor==='jar' || rule.weather || rule.effect==='rainbow') row.dataset.weather='yes';
  if ((moneySlots.includes(rule.actor) || cashFaces.has(art[rule.actor]?.src)) && moneySlots.includes(rule.ingredient)) row.dataset.money='yes';
  if (rule===catchBag) row.dataset.cashRod='yes';
  if (ghostKinds.has(rule.actor) && ghostKinds.has(rule.ingredient)) row.dataset.ghost='yes';
  row.setAttribute('aria-label',rule.name+'，'+artwork[rule.actor][0]+'加'+artwork[rule.ingredient][0]+'得到'+label);
  if (waterKinds.has(rule.actor) && waterKinds.has(rule.ingredient) && !(rule.weather&&!rule.thermal) &&
      hydroRecipe(rule.actor,rule.ingredient)) row.dataset.hydro='yes';
  const chickRecipe = !rule.weather && chickKinds.has(rule.actor) && chickKinds.has(rule.ingredient);
  row.dataset.regular = (chickRecipe || rule===emergeRule) ? 'yes' : 'no';
  for(const [,flag,,products] of previewThemes){
    if(kind && row.dataset[flag]==='yes') products.push(kind);
  }
  const formula = document.createElement('span');
  formula.className = 'formula';
  const faceFirst=yellowFaces.has(rule.actor) || labFaces.has(rule.actor);
  if (kind && (faceFirst || rule.effect==='mount')) {
    const face=faceFirst ? rule.actor : rule.ingredient;
    const item=faceFirst ? rule.ingredient : rule.actor;
    atlasFaces.set(row,{face,item,kind,formula,rule});
  }
  formula.setAttribute('aria-hidden','true');
  formula.append(atlasIcon(rule.actor, ''), formulaMark('M5 12h14M12 5v14'),
    atlasIcon(rule.ingredient, ''), formulaMark('M3 12h17m-6-6 6 6-6 6'));
  if(rule.effect==='thaw'){
    formula.append(restoreFaceIcon());
    row.setAttribute('aria-label','冻僵脸遇火恢复冻僵前的表情');
  }else if (kind) {
    const result = atlasIcon(kind, label);
    if(rule.effect==='collectPollen')result.className='pollen-icon';
    if(rule.effect==='pollinate')formula.children[0].className='pollen-icon';
    if(rule.effect==='nibbleApple')result.style.filter=appleTint;
    if(rule.effect==='sleep'){
      formula.append(atlasIcon(rule.actor,''));
      result.style.width='18px';
    }
    if (rule.effect === 'grow' || rule.effect==='snowGrow' || isFishMeal(rule)) result.style.transform = 'scale(1.22)';
    if (rule.effect === 'elongate') result.style.transform = 'scale(1.4)';
    if (rule.effect === 'puffUp') result.style.transform = 'scale(1.45)';
    if (rule.effect==='blossomRain'){
      result.style.opacity='.65';
      formula.append(formulaMark('M4 4l-2 6m10-5-4 14m12-9-3 10'));
    }
    if(rule.effect==='cashLift')formula.append(atlasIcon('rod','保留鱼竿'));
    if(rule.orbitHost)formula.append(atlasIcon(rule.orbitHost,'保留中心天体'));
    formula.append(result);
    if(rule.alternate){
      formula.append(formulaMark('M16 4 8 20'),atlasIcon(rule.alternate,'绿叶'));
      row.setAttribute('aria-label',rule.name);
    }
    if(rule.effect==='hunt')formula.append(formulaMark('M4 12h16m-7-7 7 7-7 7'));
    if(rule.effect==='bubbleLift')formula.append(formulaMark('M12 21V3m-7 7 7-7 7 7'));
    if(rule.actor==='snowman' && rule.ingredient==='fire'){
      formula.append(formulaMark('M16 4 8 20'),restoreFaceIcon());
      row.setAttribute('aria-label','雪人遇火融化成水，表情变成的雪人恢复原表情');
    }
    if(rule.aquatic) formula.append(formulaMark('M16 4 8 20'),atlasIcon(rule.aquatic,'积水中有60%概率长成水草'));
    if(rule.effect==='pumpkinBurst'||kind==='popcorn')formula.append(atlasIcon(kind,label));
    if(rule.effect==='haunt')formula.append(atlasIcon(kind,label),atlasIcon(kind,label));
  } else {
    formula.append(formulaMark('M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 4-2 5-4m2-4c2-3 3-4 5-4h3m-3-3 3 3-3 3'));
  }
  row.append(formula);
  atlasList.append(row);
  creatorFormulas.push({row,rule,inputs:[rule.actor,rule.ingredient],outputs:[kind,rule.orbitHost,rule.aquatic,rule.alternate].filter(Boolean),formula,face:atlasFaces.get(row),label:row.getAttribute('aria-label')});
}
// A stack denotes a choice for each of the three slots. Repeated flowers count.
function bouquetFormula(flowers){
  const formula=document.createElement('span');
  formula.className='formula bouquet-formula';
  for(let i=0;i<3;i++){
    if(i)formula.append(formulaMark('M5 12h14M12 5v14'));
    if(flowers.length===1){
      formula.append(atlasIcon(flowers[0],''));
      continue;
    }
    const stack=document.createElement('span');
    stack.className='flower-choice';
    stack.append(...flowers.map(k=>atlasIcon(k,'')));
    formula.append(stack);
  }
  formula.append(formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon('💐','花束'));
  return formula;
}
{
  const row=document.createElement('li'),formula=bouquetFormula(bouquetRule.choices);
  row.dataset.lab='1';
  row.dataset.bouquet='trio';
  row.setAttribute('aria-label',bouquetRule.name);
  row.append(formula);atlasList.append(row);
  creatorFormulas.push({row,inputs:bouquetRule.choices,outputs:['💐'],formula,label:bouquetRule.name});
}
{
  const row=document.createElement('li'),formula=document.createElement('span');
  const label='吃过苹果的红虫遇到叶片，变成飞舞的红色蝴蝶结';
  row.dataset.lab='2';
  row.setAttribute('aria-label',label);
  formula.className='formula';
  const worm=atlasIcon('🐛','吃过苹果的虫子');
  worm.style.filter=appleTint;
  formula.append(atlasIcon('🍃',''),formulaMark('M5 12h14M12 5v14'),worm,
    formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon('🎀',''));
  row.append(formula);atlasList.append(row);
  creatorFormulas.push({row,inputs:['🍃','🐛'],outputs:['🎀'],formula,label});
}
{
  const row=document.createElement('li'),formula=document.createElement('span');
  const label='小鸡每吃一只红虫，遇火爆开时额外掉一根辣椒';
  row.dataset.spicy='roast';
  row.setAttribute('aria-label',label);
  formula.className='formula';
  const worm=atlasIcon('caterpillar','吃过苹果的红虫');
  worm.style.filter=appleTint;
  const plus=()=>formulaMark('M5 12h14M12 5v14');
  formula.append(atlasIcon('chick',''),plus(),worm,plus(),atlasIcon('fire',''),
    formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon('roasted',''),plus(),atlasIcon('chili',''));
  row.append(formula);atlasList.append(row);
  creatorFormulas.push({row,inputs:['chick','caterpillar','fire'],outputs:['roasted','chili'],formula,label});
}
// Waves distinguish contact with the pool from combining two loose pieces.
for(const [actor,result,label] of [
  ['fire','puff','火焰触水熄灭，蒸汽上升消散'],
  ['🐳','🐳','鲸鱼浮上水面，喷水后游走']
]){
  const row=document.createElement('li');
  if(actor==='🐳')row.dataset.lab='3';
  else {
    row.dataset.hydro=row.dataset.weather='yes';
    row.dataset.surface=actor;
  }
  row.setAttribute('aria-label',label);
  const formula=document.createElement('span');
  formula.className='formula';
  const waves=formulaMark('M2 8q2-3 5 0t5 0 5 0 5 0M2 13q2-3 5 0t5 0 5 0 5 0M2 18q2-3 5 0t5 0 5 0 5 0');
  waves.style.cssText='width:30px;height:30px;color:#4badd6';
  formula.append(atlasIcon(actor,''),formulaMark('M5 12h14M12 5v14'),waves,
    formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon(result,''));
  if(actor==='🐳')formula.append(formulaMark('M4 20L20 4M7 4h13v13'));
  row.append(formula);
  atlasList.append(row);
  creatorFormulas.push({row,inputs:[actor,'water'],outputs:[result],surface:true,formula,label});
}
// Non-consuming interactions use a separate pictorial guide, not fusion rules.
{
  const row=document.createElement('li'),formula=document.createElement('span');
  const label='虫子挂在鱼竿上，吸引水里的鱼';
  row.dataset.hydro='yes';
  row.setAttribute('aria-label',label);
  formula.className='formula';
  formula.append(atlasIcon('rod','鱼竿'),formulaMark('M2 5q2 19 20 10'),atlasIcon('caterpillar','虫饵'));
  row.append(formula);
  atlasList.append(row);
  creatorFormulas.push({row,inputs:['rod','caterpillar'],outputs:[],formula,label});
}
for(const [group,a,b,out,description] of [
  [0,'🛸','🐄','abduct','外星人和火箭合成的飞碟吸走奶牛后离场'],
  [0,'🌌','🕳','weightless','银河中黑洞消失后短暂失重'],
  [0,'☀','🌏','orbit','地球围绕太阳公转'],
  [0,'☀','🪐','orbit','环状行星围绕太阳公转'],
  [0,'🌏','🌙','orbit','月亮绕地球公转'],
  [0,'🌏','🛰','orbit','卫星绕地球公转'],
  [0,'🪐','🛰','orbit','卫星绕环状行星公转'],
  [1,'tap','🌷','closedFlower','轻点花朵开合并撒出花粉']
]){
  const row=document.createElement('li');
  row.dataset.lab=String(group);
  const orbit=out==='orbit';
  row.setAttribute('aria-label',orbit?'银河环境下'+description:description);
  const formula=document.createElement('span');
  formula.className='formula';
  if(orbit)formula.append(atlasIcon('🌌','银河环境'),formulaMark('M12 4v16'));
  formula.append(out==='abduct'?saucerIcon('alien'):atlasIcon(a,''),formulaMark('M5 12h14M12 5v14'),atlasIcon(b,''),formulaMark('M3 12h17m-6-6 6 6-6 6'));
  if(out==='orbit'){
    const path=document.createElement('span');
    path.className='guide-orbit';
    path.append(atlasIcon(a,''),atlasIcon(b,''));
    formula.append(path);
  } else if(out==='abduct')formula.append(atlasIcon('🛸',''),formulaMark('M4 20L20 4M7 4h13v13'));
  else if(out==='weightless')formula.append(formulaMark('M4 8l4-5 4 5M8 3v12m4 1 4 5 4-5m-4 5V9'));
  else if(out==='closedFlower'){
    const bud=atlasIcon('🌷','');
    bud.style.transform='scaleX(.64)';
    formula.append(bud);
  } else formula.append(atlasIcon(out,''));
  row.append(formula);atlasList.append(row);
  creatorFormulas.push({row,inputs:orbit?['🌌',a,b]:[a,b],outputs:art[out]?[out]:[],formula,label:description});
}
const signalRow = document.createElement('li');
const signalFormula = document.createElement('span');
signalFormula.className = 'formula';
signalFormula.append(atlasIcon('dish','卫星天线'),formulaMark('M6 8q4 4 0 8M11 5q7 7 0 14M16 2q10 10 0 20'),atlasIcon('ufo','飞碟'));
signalRow.append(signalFormula);
atlasList.append(signalRow);
signalRow.dataset.space = 'yes';
creatorFormulas.push({row:signalRow,inputs:['dish'],outputs:['ufo'],formula:signalFormula,label:'发射信号召唤飞碟'});
function appendSpaceRecipe(input,result) {
  const row = document.createElement('li');
  row.dataset.space = 'yes';
  const label='天线模组的飞碟把'+artwork[input][0]+'变成'+artwork[result][0];
  row.setAttribute('aria-label',label);
  const formula = document.createElement('span');
  formula.className = 'formula';
  formula.append(saucerIcon('dish'),formulaMark('M5 12h14M12 5v14'),
    atlasIcon(input,artwork[input][0]),formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon(result,artwork[result][0]));
  row.append(formula);
  atlasList.append(row);
  creatorFormulas.push({row,inputs:['ufo',input],outputs:[result],formula,label});
}
for (const [input,results] of Object.entries(soloResults)) {
  for (const result of results) appendSpaceRecipe(input,result);
}
function bindModulePreview(button,inputs,outputs){
  const line=(kinds,path,label)=>{
    const div=document.createElement('div');
    const items=[...new Set(kinds)];
    div.setAttribute('aria-label',label+items.map(k=>artwork[k][0]).join('、'));
    div.append(formulaMark(path),...items.map(k=>atlasIcon(k,'')));
    return div;
  };
  const rows=[line(inputs,'M12 4v16M4 12h16','可投放'),
    line(outputs,'M3 12h18M14 5l7 7-7 7','可生成')];
  const show=()=>{
    modulePreview.replaceChildren(...rows);
    modulePreview.hidden=false;
  };
  const hide=()=>{modulePreview.hidden=true};
  button.addEventListener('pointerenter',show);
  button.addEventListener('pointerleave',hide);
  button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show()});
  button.addEventListener('blur',hide);
}
for(const [id,,inputs,outputs] of previewThemes)bindModulePreview(document.querySelector(id),inputs,outputs);
// Keep shared recipes playable when a second module supplies their ingredients.
// Match artwork so e.g. 'fire' and '🔥' count as the same ingredient.
function emotionOutputs(inputSources){
  const sources=new Set(inputSources);
  const outputs=new Set();
  let size;
  do{
    size=sources.size;
    for(const rule of labRules){
      if(rule.group!==emotionGroup || !rule.result || !sources.has(art[rule.actor].src) ||
         !sources.has(art[rule.ingredient].src))continue;
      outputs.add(rule.result);
      sources.add(art[rule.result].src);
    }
    if(sources.has(art['🥰'].src)){
      outputs.add('❤');
      sources.add(art['❤'].src);
    }
  }while(sources.size!==size);
  return [...outputs];
}
labGroups.forEach((group,i)=>{
  const inputs=[...group.trays.join('')];
  const results=i===emotionGroup ? emotionOutputs(inputs.map(k=>art[k].src)) :
    labRules.filter(r=>r.group===i).flatMap(r=>r.aquatic?[r.result,r.aquatic]:[r.result||r.actor]);
  if (i===1) results.push('rainbow');
  if (i===2) results.push('🍎','🍃','🎀','thrust','zzz');
  if (bouquetGroups.includes(i))results.push('💐');
  if (i===1||i===emotionGroup)results.push('😍');
  bindModulePreview(labButtons[i],inputs,results);
});
// Group after filtering: a face available in random play may be absent in a theme.
function groupFaceFormulas(entries=atlasFaces){
  const groups=new Map();
  for(const [row,entry] of entries){
    if(row.hidden) continue;
    const {face,item,kind,formula}=entry;
    row.replaceChildren(formula);
    // A previous selection may have grouped this row with other faces.
    entry.singleLabel??=row.getAttribute?.('aria-label')||entry.rule.name;
    row.setAttribute('aria-label',entry.singleLabel);
    const key=[art[item].src,art[kind].src].join('|');
    if(!groups.has(key)) groups.set(key,{row,item,kind,faces:new Map()});
    const group=groups.get(key);
    if(group.row!==row) row.hidden=true;
    group.faces.set(reactionKind(face),face);
  }
  for(const {row,item,kind,faces} of groups.values()){
    if(faces.size<2) continue;
    const options=[...faces.values()];
    const label=options.map(k=>artwork[k][0]).join('、')+'加'+artwork[item][0]+'得到'+artwork[kind][0];
    row.setAttribute('aria-label',label);
    const toggle=document.createElement('button');
    toggle.className='face-toggle';
    toggle.setAttribute('aria-label','查看适用表情，'+label);
    toggle.setAttribute('aria-expanded','false');
    const stack=document.createElement('span');
    stack.className='face-stack';
    stack.append(...options.slice(0,3).map(k=>atlasIcon(k,'')));
    const formula=document.createElement('span');
    formula.className='formula';
    formula.append(stack,formulaMark('M5 12h14M12 5v14'),atlasIcon(item,''),
      formulaMark('M3 12h17m-6-6 6 6-6 6'),atlasIcon(kind,''));
    toggle.append(formula,formulaMark('M6 9l6 6 6-6'));
    const panel=document.createElement('span');
    panel.className='face-options';
    panel.hidden=true;
    panel.append(...options.map(k=>atlasIcon(k,artwork[k][0])));
    toggle.addEventListener('click',()=>{
      panel.hidden=!panel.hidden;
      toggle.setAttribute('aria-expanded',String(!panel.hidden));
    });
    row.replaceChildren(toggle,panel);
  }
}
const emojiBrowser=document.querySelector('#emoji-browser');
const emojiGrid=document.querySelector('.emoji-grid');
const emojiFocus=document.querySelector('.emoji-focus');
const emojiReactions=document.querySelector('.emoji-reactions');
const emojiMode=document.querySelector('#emoji-mode');
const recipeMode=document.querySelector('#recipe-mode');
let viewingEmoji, pinnedEmoji;

// Reversed inputs and artwork aliases are the same recipe. A pool is not a
// loose drop, and different outcomes (e.g. butterfly vs. bow) stay separate.
function formulaKey({inputs,outputs,surface}){
  return [surface?'pool':'',...inputs.map(reactionKind).sort(),'→',...outputs.map(reactionKind)].join('|');
}
// Action and weather recipes belong to both the current guide and the emoji index.
function addActionFormula(inputs,outputs,label,enabled){
  const row=document.createElement('li'),formula=document.createElement('span');
  row.setAttribute('aria-label',label);
  formula.className='formula';
  for(const side of [inputs,outputs]){
    if(side===outputs)formula.append(formulaMark('M3 12h17m-6-6 6 6-6 6'));
    side.forEach((kind,i)=>{
      if(i)formula.append(formulaMark('M5 12h14M12 5v14'));
      formula.append(atlasIcon(kind,''));
    });
  }
  row.append(formula);
  atlasList.append(row);
  creatorFormulas.push({row,inputs,outputs,formula,label,enabled});
}
for(const rule of jarRules)addActionFormula(['tap',rule.result],[rule.ingredient],'点击天气瓶释放天气');
addActionFormula(['bucket','water'],['bucket'],'水桶盛水');
addActionFormula(['bucket'],['water'],'倾倒水桶');
for(const fish of ['fish','🐠'])addActionFormula(['rod',fish],[fish,'wing'],'在水中钓鱼，有机会长出翅膀飞走');
addActionFormula(['🥰'],['❤'],'爱心散开',inLab);
function buildEmojiIndex(){
  const index=new Map(),seen=new Set();
  // Both named pieces and lab symbols use the same artwork files.
  const src=k=>art[k].src;
  function add(entry){
    const {inputs,outputs}=entry;
    const signature=formulaKey(entry);
    if(seen.has(signature))return;
    seen.add(signature);
    for(const k of [...inputs,...outputs]){
      if(k==='tap')continue;
      const id=src(k);
      if(!index.has(id))index.set(id,{kind:k,entries:new Set()});
      index.get(id).entries.add(entry);
    }
  }
  for(const entry of creatorFormulas)add(entry);
  return index;
}
function showEmoji(button,entry){
  if(viewingEmoji===button)return;
  viewingEmoji?.classList.remove('viewing');
  viewingEmoji=button;
  button.classList.add('viewing');
  emojiFocus.src=art[entry.kind].src;
  emojiFocus.alt=button.getAttribute('aria-label');
  const faces=new Map(),rows=[];
  for(const {formula,face,label} of entry.entries){
    const row=document.createElement('li');
    const copy=formula.cloneNode(true);
    row.setAttribute('aria-label',label);
    row.append(copy);
    if(face)faces.set(row,{...face,formula:copy});
    rows.push(row);
  }
  groupFaceFormulas(faces);
  emojiReactions.replaceChildren(...rows.filter(row=>!row.hidden));
  for(const img of emojiReactions.querySelectorAll('img')){
    if(img.src===emojiFocus.src)img.classList.add('match');
  }
  emojiReactions.scrollTop=0;
}
function groupedEmojiIds(index){
  const categories=[
    ['陆地动物与昆虫',['chick','hatchingChick','zzz','cat','heart_eyes_cat','startledCat','ox','🐄','horse','zebra','rider','wing','caterpillar','🦋','🎀','🐝','snail','thrust','turtle']],
    ['水生生物与钓鱼',['fish','🐠','🐡','🦈','🐳','🫧','🐚','🪸','kelp','rod','bucket']],
    ['植物与花朵',['seedling','tulip','🌻','🌹','💐','🌸','🥀','🌳','🍃','🍄']],
    ['食物与糖果',['egg','friedEgg','🥩','🧀','🧈','roasted','chili','fishCake','milk','corn','popcorn','🍎','🥧','🍞','🥖','🥐','🥪','🍔','🍕','🍩','🍯','candy','lollipop','chocolate']],
    ['天气与元素',['water','ice','fire','blast','puff','sun','cloud','rain_cloud','lightning','rainbow','snowflake','snowfall','snowman','tornado','jar','jar_sun','jar_rain_cloud','jar_snowfall','jar_tornado']],
    ['太空与探索',['🌏','moon','🪐','star','☄','🌌','🕳','rocket','🛰','dish','🛸','👽','robot']],
    ['节日、物品与符号',['ghost','plainPumpkin','pumpkin','flashlight','gift','🎈','money','dollar','flyingMoney','nothing','heart','broken_heart','💢']]
  ];
  const remaining=new Set(index.keys());
  const groups=[];
  const faces=new Set([...yellowFaces,...labFaces].map(k=>art[k].src));
  for(const [label,kinds] of categories){
    const ids=kinds.map(k=>art[k]?.src).filter(id=>!faces.has(id)&&remaining.delete(id));
    if(ids.length)groups.push([label,ids]);
  }
  // New recipes stay visible before the final face group, even without a category.
  const other=[...remaining].filter(id=>!faces.has(id));
  if(other.length)groups.push(['其他',other]);
  groups.push(['黄豆脸',[...faces].filter(id=>remaining.has(id))]);
  return groups;
}
function populateEmojiGrid(){
  const index=buildEmojiIndex();
  const names={wing:'翅膀',zzz:'睡眠',sleep:'睡觉的小鸡',thrust:'火箭蜗牛'};
  for(const [label,ids] of groupedEmojiIds(index)){
    const group=document.createElement('div');
    group.className='emoji-category';
    group.setAttribute('role','group');
    group.setAttribute('aria-label',label);
    emojiGrid.append(group);
    for(const id of ids)appendEmojiButton(group,id);
  }
  function appendEmojiButton(group,id){
    const entry=index.get(id);
    const button=document.createElement('button');
    button.setAttribute('aria-label',artwork[entry.kind]?.[0]||names[entry.kind]);
    button.setAttribute('aria-pressed','false');
    const icon=atlasIcon(entry.kind,'');
    icon.draggable=false;
    button.append(icon);
    const previewEmoji=()=>{if(!pinnedEmoji)showEmoji(button,entry)};
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')previewEmoji()});
    button.addEventListener('focus',previewEmoji);
    button.addEventListener('click',()=>{
      pinnedEmoji?.setAttribute('aria-pressed','false');
      pinnedEmoji=pinnedEmoji===button ? null : button;
      if(pinnedEmoji)button.setAttribute('aria-pressed','true');
      showEmoji(button,entry);
    });
    group.append(button);
    if(!viewingEmoji)showEmoji(button,entry);
  }
}
function changeAtlasMode(byEmoji){
  if(byEmoji && !viewingEmoji)populateEmojiGrid();
  atlas.classList.toggle('by-emoji',byEmoji);
  recipeMode.setAttribute('aria-pressed',String(!byEmoji));
  emojiMode.setAttribute('aria-pressed',String(byEmoji));
  atlasList.hidden=byEmoji;
  emojiBrowser.hidden=!byEmoji;
}
recipeMode.addEventListener('click',()=>changeAtlasMode(false));
emojiMode.addEventListener('click',()=>changeAtlasMode(true));
// These entries describe taps, weather, visits and chain reactions. All other
// two-body recipes must agree with the live collision rules in this session.
const indirectAtlasRules=new Set([emergeRule,treeTapRule,...pollenRules,pollinateRule,
  ...jarRules,...snowFaceRules.values(),snowPackRule,...sunshineRules.values(),angerRelayRule,heatRelayRule]);
function atlasRuleEnabled({row,rule,enabled}){
  if(enabled && !enabled())return false;
  const {lab,bouquet,spicy,space}=row.dataset;
  if(bouquet==='trio')return bouquetGroups.some(hasLab);
  if(spicy==='roast')return hasLab(2);
  if(lab!==undefined && !bouquet && !hasLab(Number(lab)))return false;
  if(!rule)return !space || !regular || hasTheme('space');
  if(indirectAtlasRules.has(rule))return !weatherBlocked(rule);
  const active=sceneRecipe(rule.actor,rule.ingredient);
  return active && !weatherBlocked(active) && reactionKind(active.result)===reactionKind(rule.result);
}
function reachableFormulas(){
  const initial=regular?trayPages.flat():randomKinds;
  const available=new Set(['tap',...initial.map(reactionKind)]);
  const canUse=k=>available.has(reactionKind(k));
  const pending=new Set(creatorFormulas.filter(atlasRuleEnabled)),visible=new Set();
  // Start at the tray and follow chains. A recipe can't unlock its own inputs.
  let previousSize;
  do{
    previousSize=available.size;
    for(const entry of pending){
      const trio=entry.row.dataset.bouquet==='trio';
      if(!(trio?entry.inputs.some(canUse):entry.inputs.every(canUse)))continue;
      pending.delete(entry);
      visible.add(entry);
      for(const kind of entry.outputs)available.add(reactionKind(kind));
    }
  }while(previousSize!==available.size);
  return {visible,flowers:bouquetRule.choices.filter(canUse)};
}
document.querySelector('.atlas-trigger').addEventListener('click', () => {
  if(oceanGame)releaseOceanKeys();
  const scope=regular && !choices.hidden?null:reachableFormulas();
  const seen=new Set();
  for(const entry of creatorFormulas){
    const key=formulaKey(entry);
    const {row}=entry;
    row.hidden=!!(scope && !scope.visible.has(entry)) || seen.has(key);
    if(row.hidden)continue;
    seen.add(key);
    if(row.dataset.bouquet==='trio'){
      const flowers=scope?.flowers??bouquetRule.choices;
      row.replaceChildren(bouquetFormula(flowers));
      row.setAttribute('aria-label',flowers.join('、')+'任选三朵扎成花束，可以重复');
    }
  }
  groupFaceFormulas();
  releaseDrag();
  atlas.showModal();
  atlasList.scrollTop=0;
});
// Keep removal history separate from the playable pool. Named and Unicode
// kinds can reference the same Twemoji file, so compare their artwork IDs.
const reserveHistory=[
  ...'🐠🐡🐳🐙🦈🐚🪸🐌🧃🥡',
  ...'🌀🧱🏀🌊🌩🌋','jar-1f30a','jar-1f329','jar-1f30b',
  ...'🎈🍄🌵🌙💧🌧🌱✨🌠💐🍁🍂🍃🪨🍎🐛🪱🌲🌴🪾🌬🌺🍀☘🪴🥥🌼🫧','😶‍🌫️','🥹'
];
function artworkId(kind){
  return artwork[kind]?.[1] || (kind.startsWith('jar-') ? kind :
    [...kind].filter(c=>kind.includes('\u200d')||c!=='\uFE0F').map(c=>c.codePointAt(0).toString(16)).join('-'));
}
function reserveItems(){
  const used=new Set([
    ...randomKinds,...labSymbols,...yellowFaces,...labFaces,
    ...previewThemes.flatMap(([, ,inputs,outputs])=>[...inputs,...outputs]),
    ...atlasRules.flatMap(r=>[r.actor,r.ingredient,r.result,r.aquatic,stateResults[r.effect]?.[0]]),
    '🌵','🍀' // Balloon contact and duplicate rewards are handled outside the recipe table.
  ].filter(Boolean).map(artworkId));
  return reserveHistory.filter(kind=>{
    const id=artworkId(kind);
    if(used.has(id))return false;
    used.add(id);
    return true;
  });
}
const reserve=document.querySelector('#reserve');
const reserveList=document.querySelector('.reserve-list');
document.querySelector('.reserve-trigger').addEventListener('click',()=>{
  const jarNames={'jar-1f30a':'海啸瓶','jar-1f329':'雷暴瓶','jar-1f30b':'火山瓶'};
  reserveList.replaceChildren(...reserveItems().map(kind=>{
    const card=document.createElement('li');
    const img=document.createElement('img');
    img.src='twemoji/'+artworkId(kind)+'.svg';
    img.alt=jarNames[kind]||kind;
    img.draggable=false;
    card.append(img);
    return card;
  }));
  modulePreview.hidden=true;
  reserve.showModal();
  reserveList.scrollTop=0;
});
for(const panel of [atlas,reserve]){
  panel.querySelector('.atlas-close').addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const bounds = panel.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
  });
}

installOceanControls();
if (new URLSearchParams(location.search).get('mode') === 'regular') switchMode(true,true);

'use strict';

// Keep persistent gameplay data, never the old Matter body or links to other
// pieces (drag, rod, orbit, etc.). The beam still needs the original pose.
const cargoStateKeys = [
  'meals','redWorms','appleFed','isSquare','extraMeals','heightScale','closed',
  'beforeFreeze','snowFace','snowFaceRadius','sleepRemaining','pollination','born','idleMs',
  'airTime','emotionBurst','puffUntil','bigPuffUntil','exploded','hits'
];
function cargoState(p) {
  const state={};
  for(const key of cargoStateKeys)if(p[key]!==undefined)state[key]=p[key];
  if(p.reactionCounts)state.reactionCounts={...p.reactionCounts};
  return state;
}
function collectCargoPiece(p,elapsed) {
  return {kind:p.kind,radius:p.puff?.base??p.radius,...cargoState(p),
    ...p.body.position,angle:p.body.angle,start:elapsed};
}

function cargoPair(a,b) {
  const rule=sceneRecipe(a.kind,b.kind);
  // Fishing and hunting require live contact with a reusable rod or shark.
  if(!rule || weatherBlocked(rule) || rule.effect==='cashLift' || rule.effect==='hunt')return;
  const [actor,item]=a.kind===rule.actor?[a,b]:[b,a];
  const {effect}=rule;
  if((actor.isSquare||item.isSquare) && effect!=='grow' && effect!=='roast')return;
  if(effect==='grow' && isFullChick(actor))return;
  if(effect==='sleep' && (actor.sleepRemaining||item.sleepRemaining))return;
  if(effect==='fishMeal' && actor.meals>=2)return;
  if(effect==='elongate' && actor.reactionCounts?.elongate)return;
  if(effect==='snowGrow' && actor.reactionCounts?.snowGrow>=3)return;
  if(effect==='puffUp' && actor.bigPuffUntil>physics.timing.timestamp)return;
  if((effect==='puffUp'||effect==='bubbleLift') && hydro?.ice?.solid)return;
  return {actor,item,rule};
}

// At most five pieces. First use as many ingredients as possible, then
// prefer cooking a fed chick over spending the same flame on corn.
function cargoPlan(cargo) {
  if(!cargo.length)return {score:0,actions:[]};
  const [first,...rest]=cargo;
  let best;
  function offer(action,consumed,score) {
    const next=cargoPlan(rest.filter(p=>!consumed.includes(p)));
    if(!best || score+next.score>best.score)
      best={score:score+next.score,actions:[action,...next.actions]};
  }
  for(const other of rest){
    const pair=cargoPair(first,other);
    if(!pair)continue;
    const roast=pair.rule.effect==='roast';
    const fed=pair.rule.result==='roasted' &&
      (pair.actor.redWorms || pair.actor.radius>modules['core/config'].arena.radius);
    offer(pair,[other],20+(fed?2:roast?1:0));
  }
  if(bouquetGroups.some(hasLab) && bouquetFlowers.has(first.kind)){
    const flowers=rest.filter(p=>bouquetFlowers.has(p.kind));
    for(let i=0;i<flowers.length;i++)for(const b of flowers.slice(i+1)){
      const inputs=[first.kind,flowers[i].kind,b.kind];
      offer({rule:bouquetRule,inputs},[flowers[i],b],30);
    }
  }
  offer({actor:first},[],0);
  return best;
}

function resolveCargo(cargo) {
  const now=physics.timing.timestamp;
  const live=cargo.filter(p=>!isFlutterKind(p.kind)||p.born===undefined||now-p.born<butterflyLifetime);
  const {actions}=cargoPlan(live);
  return [...actions.filter(a=>a.rule),...actions.filter(a=>!a.rule)].flatMap(cargoProducts);
}
function cargoProducts({actor,item,rule,inputs}) {
  if(!rule){
    const options=soloResults[reactionKind(actor.kind)];
    const kind=options ? options[Math.floor(Math.random()*options.length)] : actor.kind;
    return [{...(options?{}:actor),kind,rule:{actor:'ufo',ingredient:actor.kind}}];
  }
  if(rule===bouquetRule)return [{kind:'💐',radius:bouquetRadius,rule,inputs}];
  const effect=rule.effect;
  if(effect==='roast'||effect==='pumpkinBurst'){
    const seen=new Set();
    return foodProducts(actor,rule.result).map(kind=>{
      const muted=seen.has(kind);
      seen.add(kind);
      return {kind,rule,muted};
    });
  }
  if(effect==='fishMeal')return [{...actor,rule,meals:(actor.meals||0)+1,radius:actor.radius+3}];
  if(effect==='bubbleLift'||effect==='blossomRain')return [{rule,kind:rule.result,effectOnly:true}];
  if(effect==='puffUp'||effect==='dash'||effect==='thrust')return [{...actor,rule,muted:effect!=='puffUp'}];
  if(effect==='unwrap')return [{kind:modules['emoji/catalog'].randomKind(),rule}];
  if(effect==='melt')return [{kind:'water',rule}];
  if(effect==='nibbleApple')return [{...actor,rule,appleFed:true}];
  if(rule.result==='🦋' && item.appleFed)rule={...rule,result:'🎀'};
  if(reactions.weather?.scene?.kind==='rain_cloud' && reactionKind(actor.kind)==='snowflake' &&
    reactionKind(item.kind)==='sun')rule={...rule,effect:'rainbow',result:'rainbow'};

  // Run the same one-step state transition as a ground collision, on a body
  // that is never added to the scene. No duplicate growth or thaw rules.
  const p={...actor,...cargoState(actor),body:Bodies.circle(width/2,height/2,actor.radius)};
  const detached={
    remove(){},
    squareChick(piece){
      piece.extraMeals=piece.isSquare?piece.extraMeals+1:0;
      piece.isSquare=true;
    }
  };
  reactions.contact(p,{...item,body:{position:{x:width/2+30,y:height/2}}},detached,seedRecipe(rule));
  if(!p.reaction)return [{...actor,rule,muted:true},{...item,rule,muted:true}];
  rule=p.reaction.rule;
  if(rule.group===emotionGroup || rule.ingredient==='💐' || rule.ingredient==='chili' ||
    rule.group===breadGroup || rule.relief)resizeEmotion(p,p.reaction,rule.duration);
  reactions.advance(p,rule.duration,350,detached,false);
  const result={...cargoState(p),kind:p.kind,radius:p.radius,rule};
  if(isFlutterKind(p.kind)&&!isFlutterKind(actor.kind))delete result.born;
  const out=[result];
  if(effect==='scare')out.push({...item,rule,muted:true});
  if(effect==='haunt')out.push({kind:'ghost',rule,muted:true},{kind:'ghost',rule,muted:true});
  return out;
}

function releaseCargoPiece(entry,now) {
  const {rule,kind}=entry;
  const x=width/2, y=height*.21+30;
  if(rule.effect==='blossomRain'){
    const source=(kind,dx)=>({kind,radius:22,body:{angle:0,position:{x:x+dx,y}}});
    startBlossomRain(source(rule.actor,-22),source(rule.ingredient,22));
    return null;
  }
  if(rule.effect==='bubbleLift'){
    (hydro.cleanups??=[]).push({x,y,start:now});
    return null;
  }
  if(isFlutterKind(kind)&&now-entry.born>=butterflyLifetime)return null;
  const p=world.spawn(x,Math.max(y,entry.radius||22),kind,entry.radius);
  if(!p)return null;
  Object.assign(p,cargoState(entry));
  if(p.isSquare){
    // squareChick advances one step on existing bricks; restore the stage exactly.
    p.extraMeals=(entry.extraMeals||0)-1;
    world.squareChick(p);
  }
  if(rule.restoreSnow && reactions.weather?.scene?.kind==='snowfall')reactions.weather.scene.hits.add(p.body.id);
  if(rule.effect==='fusion')finishLabReaction(p,rule);
  if(rule.effect==='angerBurst')burstAnger(p,now,{rule});
  if(rule.weather && kind==='blast')detonateWeather(p);
  if(!pieces.has(p.body.id))return null;
  if(rule.effect==='puffUp')inflatePuffer(p,true);
  if(rule.effect==='bless'){
    p.ascent={mask:p.body.collisionFilter.mask,elapsed:0};
    p.body.collisionFilter.mask=0;
    Body.setStatic(p.body,true);
  }
  if(rule.effect==='dash'||rule.effect==='thrust'){
    p.reaction={rule,elapsed:0,offset:{x:0,y:-32},foodRadius:22};
  }
  p.cooldown=350;
  return p;
}

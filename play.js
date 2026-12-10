'use strict';
const { Engine, Bodies, Body, Composite, Events } = Matter;
const { artwork, baseKinds } = modules['emoji/catalog'];
const { ReactionEngine } = modules['reactions/ReactionEngine'];
const { findRecipe, squareMealLimit, isFullChick } = modules['reactions/ReactionRules'];
let reactions = new ReactionEngine();
let physics;
let pieces = new Map();
const art = {};
function loadArt(key, file) {
  const image = new Image();
  image.src = 'twemoji/' + file + '.svg';
  art[key] = image;
}
for (const [kind, [, file]] of Object.entries(artwork)) loadArt(kind, file);
art.squareChick = new Image();
art.squareChick.src = 'chick-square.svg';
loadArt('sleep', 'sleeping-chick');
loadArt('thrust', 'mounted-snail');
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
const world = {
  burstFood(piece,resultKind) {
    const {radius, body} = piece;
    const baseRadius = modules['core/config'].arena.radius;
    const roundStages = Math.ceil((height/2-baseRadius)/(1.5*baseRadius));
    const stage = piece.isSquare ? roundStages+1+piece.extraMeals :
      Math.max(0,Math.round((radius-baseRadius)/(1.5*baseRadius)));
    const count = resultKind==='popcorn' ? 2 : 1+stage;
    const ring = count===1 ? 0 : 22/Math.sin(Math.PI/count);
    const margin = ring+23;
    const cx = Math.max(margin,Math.min(width-margin,body.position.x));
    const cy = Math.max(margin,Math.min(height-margin,body.position.y));
    world.remove(piece);
    const phase = -Math.PI/2 + (Math.random()-.5)*.45;
    for (let i=0;i<count;i++) {
      const angle = phase+i*2*Math.PI/count;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const product = world.spawn(cx+dx*ring,cy+dy*ring,resultKind);
      const speed = 8+count*.35+Math.random()*2;
      Body.setVelocity(product.body,{x:dx*speed,y:dy*speed-2});
      Body.setAngularVelocity(product.body,(Math.random()-.5)*.36);
      product.popElapsed = 0;
    }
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
    reactions.water.releaseContents(piece);
    pieces.delete(piece.body.id);
    Composite.remove(physics.world,piece.body);
  },
  spawn(x,y,kind,radius=22) {
    if (pieces.size >= 55) world.remove(pieces.values().next().value);
    const body = Bodies.circle(x,y,radius,{restitution:.52,friction:.08});
    const piece = {body,kind,radius,cooldown:0};
    pieces.set(body.id,piece);
    Composite.add(physics.world,body);
    return piece;
  }
};
const status = document.querySelector('output');
const reactionFeed = document.querySelector('.reaction-feed');
function announceReaction(rule, result) {
  const note = document.createElement('div');
  note.className = 'reaction-note';
  for (const kind of [rule.actor, rule.ingredient, result]) {
    const icon = document.createElement('img');
    icon.src = art[kind].src;
    icon.alt = '';
    note.append(icon);
  }
  note.addEventListener('animationend', event => {
    if (event.target === note) note.remove();
  });
  reactionFeed.replaceChildren(note);
}
function collide({pairs}) {
  for (const pair of pairs) {
    const {bodyA,bodyB} = pair;
    const a = pieces.get(bodyA.id), b = pieces.get(bodyB.id);
    if (!a || !b) continue;
    const newest = bodyA.id > bodyB.id ? a : b;
    const guided = drag?.body === bodyA || drag?.body === bodyB;
    if (!guided && (pair.skipDropReaction || newest.freeFallUntil > physics.timing.timestamp)) {
      // A resting pair stays quiet until separated, even after the initial fall ends.
      pair.skipDropReaction = true;
      continue;
    }
    delete pair.skipDropReaction;
    const before = pieces.size;
    reactions.contact(a,b,world);
    if (pieces.size < before) status.textContent = (a.reaction || b.reaction).rule.name;
  }
}

let slots = ['seedling','water','chick','corn','fire','hungry'];
const regularSlots = ['chick','caterpillar','fire','corn','hungry'];
const autoPairChance = 0.5;
const refreshSlots = Array.from({length:Math.max(slots.length,regularSlots.length)},(_,index) => {
  const button = document.createElement('button');
  const icon = document.createElement('img');
  icon.alt='';
  button.append(icon);
  document.querySelector('nav').append(button);
  function show() {
    button.hidden = index >= slots.length;
    if (button.hidden) return;
    icon.src = art[slots[index]].src;
    button.setAttribute('aria-label','投入'+artwork[slots[index]][0]);
  }
  show();
  button.onclick = () => {
    const kind = slots[index];
    const targets = [...pieces.values()].filter(p=>{
      const rule = findRecipe(kind,p.kind);
      if (!rule || (rule.effect==='grow' && isFullChick(p))) return false;
      return !p.reaction || (rule.effect==='grow' && p.reaction.rule.effect==='grow');
    });
    const autoPair = targets.length > 0 && Math.random() < autoPairChance;
    let x = 24+Math.random()*(width-48);
    if (autoPair) {
      x = targets[Math.floor(Math.random()*targets.length)].body.position.x;
    } else {
      for (let tries=0; tries<10 && targets.some(({body})=>x>body.bounds.min.x-24 && x<body.bounds.max.x+24); tries++) {
        x = 24+Math.random()*(width-48);
      }
    }
    const dropped = world.spawn(Math.max(24,Math.min(width-24,x)),24,kind);
    if (!autoPair) dropped.freeFallUntil = physics.timing.timestamp+1100;
    if (regular) return;
    const options = baseKinds.filter(k=>!slots.includes(k));
    slots[index] = options[Math.floor(Math.random()*options.length)];
    show();
  };
  return show;
});
function rerollSlots() {
  if (regular || gameScreen.hidden || atlas.open || pausePanel.open || switchingMode) return;
  const pool = baseKinds.filter(kind=>!slots.includes(kind));
  slots = slots.map(() => pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  refreshSlots.forEach(refresh=>refresh());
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
  releaseDrag();
  for (const piece of pieces.values()) world.remove(piece);
  reactions = new ReactionEngine();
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
  return [...pieces.values()].sort((a,b) => Number(!!b.isSquare)-Number(!!a.isSquare));
}
function hitBody(point, touch = false) {
  const bodies = piecesBackToFront().map(piece => piece.body);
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
function releaseDrag(event) {
  if (!drag || (event && event.pointerId !== drag.id)) return;
  const { body, id, velocity, lastMove } = drag;
  drag = null;
  preview.hidden = true;
  bin.classList.remove('ready');
  Body.setStatic(body, false);
  const flick = event?.type === 'pointerup' && performance.now() - lastMove < 90;
  const limit = Math.min(1, 14 / (Matter.Vector.magnitude(velocity) || 1));
  Body.setVelocity(body, Matter.Vector.mult(velocity, flick ? limit : 0));
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  canvas.style.cursor = 'default';
  if (event?.type === 'pointerup' && overBin(event)) {
    world.remove(pieces.get(body.id));
    status.textContent = '已丢弃表情';
  } else if (pieces.get(body.id)?.isSquare) {
    Body.setStatic(body,true);
  }
}
canvas.addEventListener('pointerdown', event => {
  if (drag || event.button !== 0) return;
  const point = pointerPosition(event);
  const body = hitBody(point, event.pointerType === 'touch');
  if (!body) return;
  delete pieces.get(body.id).freeFallUntil;
  for (const pair of physics.pairs.list) {
    if (pair.bodyA===body || pair.bodyB===body) delete pair.skipDropReaction;
  }
  canvas.setPointerCapture(event.pointerId);
  drag = { body, id: event.pointerId, point, offset: Matter.Vector.sub(body.position, point),
    velocity: { x: 0, y: 0 }, lastMove: -Infinity };
  Body.setAngularVelocity(body, 0);
  Body.setStatic(body, true);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', event => {
  const point = pointerPosition(event);
  if (!drag) canvas.style.cursor = hitBody(point) ? 'grab' : 'default';
  else if (drag.id === event.pointerId) {
    drag.point = point;
    drag.lastMove = performance.now();
    bin.classList.toggle('ready', overBin(event));
    preview.hidden = point.x >= 0;
    if (!preview.hidden) {
      const piece = pieces.get(drag.body.id);
      preview.src = art[piece.isSquare ? 'squareChick' : piece.sleepRemaining ? 'sleep' : piece.kind].src;
      preview.style.width = (piece.radius * 2 * canvas.clientWidth / width) + 'px';
      preview.style.left = event.clientX + 'px';
      preview.style.top = event.clientY + 'px';
    }
  }
});
canvas.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY) return;
  const body = drag?.body ?? hitBody(pointerPosition(event));
  if (!body) return;
  event.preventDefault();
  if (pieces.get(body.id)?.isSquare) return;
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
  ctx.drawImage(sprite, -radius, -halfHeight, radius * 2, halfHeight * 2);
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
  stamp(meal.rule.ingredient,meal.foodRadius*shrink);
  ctx.restore();
}

function drawMeal(piece, mouthX, mouthY, t, offsetScaleX=1) {
  const {offset} = piece.reaction;
  drawSwallow({x:offset.x*offsetScaleX,y:offset.y},mouthX,mouthY,t,piece.reaction);
  for (const worm of piece.incomingWorms || []) {
    const from = {x:worm.offset.x*offsetScaleX,y:worm.offset.y};
    drawSwallow(from,mouthX,mouthY,modules['reactions/ReactionRules'].approachProgress(worm),worm);
  }
}

function drawParticipant(piece) {
  const { kind, radius, body, reaction } = piece;
  const h = radius * (piece.heightScale || 1);
  if (!reaction) {
    ctx.rotate(body.angle);
    if (piece.popElapsed !== undefined) {
      const t=piece.popElapsed/420;
      const scale=1-.48*Math.exp(-5*t)*Math.cos(11*t);
      ctx.scale(scale,scale);
    }
    stamp(piece.isSquare ? 'squareChick' : piece.sleepRemaining ? 'sleep' : kind, radius, h);
    return;
  }
  const { rule, offset } = reaction;
  const t = Math.min(1, reaction.elapsed / rule.duration);
  const wave = Math.sin(Math.PI * t);
  const mix = Math.max(0, Math.min(1, (t - .32) / .58));
  const absorb = Math.max(0, 1 - t / .63);
  const effect = rule.effect;
  if (effect==='eat') {
    const reveal = Math.min(1,Math.max(0,(t-.65)/.35));
    ctx.save();
    ctx.rotate(body.angle);
    stamp(kind,radius,h,1-reveal);
    stamp(rule.result,radius,h,reveal);
    ctx.restore();
    const mouthY = radius*.38;
    drawSwallow(offset,-Math.sin(body.angle)*mouthY,Math.cos(body.angle)*mouthY,Math.min(1,t/.75),reaction);
    return;
  }
  if (effect==='roast') {
    roastAnticipation(t);
    ctx.rotate(body.angle);
    stamp(kind,radius);
    stamp('fire',radius*.65,radius*.65,Math.sin(Math.PI*t));
    return;
  }
  if (effect==='grow') {
    ctx.save();
    ctx.rotate(body.angle);
    stamp(kind,radius);
    ctx.restore();
    // The original 36-unit chick artwork has its beak centered at (18,14).
    const mouthY = -radius*4/18;
    drawMeal(piece,-Math.sin(body.angle)*mouthY,Math.cos(body.angle)*mouthY,t);
    return;
  }

  // The ingredient starts at the point of contact, in world coordinates.
  ctx.save();
  ctx.translate(offset.x * absorb, offset.y * absorb);
  const pulse = effect === 'soothe' ? 1 + .25 * Math.sin(5 * Math.PI * t) : 1;
  stamp(rule.ingredient, 22 * absorb * pulse, 22 * absorb * pulse, Math.min(1, absorb * 2));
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
  const next = rule.result || (effect === 'sleep' || effect === 'thrust' ? effect : null);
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

function roastAnticipation(t) {
  const squeeze = Math.sin(Math.PI*Math.min(1,t/.82)/2)**2;
  const release = Math.max(0,(t-.82)/.18);
  ctx.scale(1-.26*squeeze+.32*release,1+.10*squeeze-.15*release);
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
  const squash = .10*Math.sin(u*Math.PI*3)*Math.exp(-2*u)*(1-u);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1/spriteScaleY,1);
  if (roasting) roastAnticipation(t);
  if (mix<1) {
    ctx.save();ctx.rotate(body.angle*(1-mix));
    stamp('chick',radius*(1+squash),radius*(1-squash),1-mix);
    ctx.restore();
  }
  const image = art.squareChick;
  if (mix>0 && image.naturalWidth) {
    // Allow for spring overshoot before painting. Keep a visible gap to the chamber.
    const inset = side*.007;
    const h = Math.min(side*(1-squash),height-2*inset);
    const w = Math.min(wide*(1+squash),width*spriteScaleY-2*inset);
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
    stamp('fire',radius*.42,radius*.42,Math.sin(Math.PI*t));
  } else if (reaction) {
    const mouthY=-radius*4/18;
    const angle=piece.isSquare ? 0 : body.angle;
    drawMeal(piece,-Math.sin(angle)*mouthY,Math.cos(angle)*mouthY,t,spriteScaleY);
  }
  ctx.restore();
}
function draw() {
  const rect = canvas.getBoundingClientRect();
  const spriteScaleY = rect.height > 0 ? (rect.width / width) / (rect.height / height) : 1;
  ctx.clearRect(0,0,width,height);
  const pool = reactions.water.pools[0];
  if (pool.volume) {
    ctx.beginPath();ctx.moveTo(0,height);
    for(let x=0;x<=width;x+=4) ctx.lineTo(x,pool.surface(x));
    ctx.lineTo(width,height);ctx.fillStyle='#72cbe5aa';ctx.fill();
  }
  for(const d of reactions.water.droplets){
    ctx.fillStyle='#a5eaff';ctx.beginPath();ctx.arc(d.x,d.y,2,0,Math.PI*2);ctx.fill();
  }
  for(const p of piecesBackToFront()){
    if (drag?.body === p.body && !preview.hidden) continue;
    ctx.save();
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
    drawParticipant(p);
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
    if (piece.isSquare) continue;
    drift.set(piece, { speed: 1.1 + Math.random() * 2, rise: 0 });
  }
}
document.querySelector('.pause-trigger').addEventListener('click', () => {
  startDrift();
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
  endDrift();
  pausePanel.close();
}
document.querySelector('#resume').addEventListener('click', resumePlay);
pausePanel.addEventListener('cancel', event => {
  event.preventDefault();
  resumePlay();
});
function frame(now){
  if (refreshMotion) refreshMotion.tick(now-refreshMotion.started);
  accumulated+=Math.min(75,now-previous);previous=now;
  while(accumulated>=step){
    accumulated-=step;
    if (pausePanel.open || gameScreen.hidden) {
      if (!gameScreen.hidden || !reducedMotion.matches) floatPieces();
      continue;
    }
    moveDraggedBody();
    Engine.update(physics,step);
    reactions.water.step(step,0);
    for(const p of pieces.values()){
      if (p.popElapsed !== undefined) {
        p.popElapsed += step;
        if (p.popElapsed>=420) delete p.popElapsed;
      }
      const active = p.reaction;
      reactions.advance(p,step,350,world,false);
      if (active && !p.reaction) {
        const rule = active.rule;
        // Unwrapping appends the actual randomly drawn gift to the world.
        const result = rule.effect === 'unwrap' ? Array.from(pieces.values()).pop().kind :
          (stateResults[rule.effect]?.[0] || rule.result || p.kind);
        announceReaction(rule, result);
      }
      if(pieces.has(p.body.id)) reactions.water.interact(p,step,drag?.body === p.body,1);
    }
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
function selectChick() {
  choices.hidden = false;
  station.classList.add('selecting');
  choose.focus({preventScroll:true});
}
choose.addEventListener('click', () => {
  const icon = choose.querySelector('img').getBoundingClientRect();
  const rect = canvas.getBoundingClientRect();
  const start = pointerPosition({clientX:icon.left+icon.width/2,clientY:icon.top+icon.height/2});
  world.spawn(start.x,start.y,'chick',icon.width*width/rect.width/2);
  choices.hidden = true;
  station.classList.remove('selecting');
  document.querySelector('nav button').focus({preventScroll:true});
});
document.querySelector('.clear-trigger').addEventListener('click', () => { if (regular) selectChick(); });
miniChamber.prepend(canvas);
for (const [x, y] of [[.17,.18],[.71,.30],[.36,.52],[.83,.68],[.21,.85]]) {
  world.spawn(x*width,y*height,baseKinds[Math.floor(Math.random() * baseKinds.length)]);
}
startDrift();
requestAnimationFrame(frame);
const regularButton = document.querySelector('.regular-mode');
let randomSession;
function changeSession(toRegular) {
  releaseDrag();
  drift.clear();
  if (toRegular) {
    randomSession = { physics, pieces, slots, reactions };
    physics = createArena();
    pieces = new Map();
    slots = [...regularSlots];
    reactions = new ReactionEngine();
  } else {
    ({ physics, pieces, slots, reactions } = randomSession);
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
  const pool = [...baseKinds];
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
      if(t<0 || (!item.piece && pieces.size>=55)) continue;
      if(!item.piece) item.piece=world.spawn(item.x,height+margin,item.kind);
      const y=item.y+(height+margin-item.y)*(1-t)**2;
      Body.setPosition(item.piece.body,{x:item.x,y});
    }
    if(now>=1560+(count-1)*90 && arrivals.every(item=>item.piece) && old.every(e=>!pieces.has(e.piece.body.id))) {
      reactions=new ReactionEngine();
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
        selectChick();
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
  grow: ['chick', '小鸡长大'], sleep: ['sleep', '小鸡入睡'],
  dash: ['turtle', '乌龟加速'], elongate: ['tulip', '花茎长高'],
  melt: ['water', '融成积水'], thrust: ['thrust', '蜗牛升空'],
  unwrap: [null, '随机表情']
};
function atlasIcon(kind, label) {
  const image = document.createElement('img');
  image.src = art[kind].src;
  image.alt = label;
  return image;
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
for (const rule of modules['reactions/ReactionRules'].reactionRules) {

  const [kind, label] = stateResults[rule.effect] || [rule.result, artwork[rule.result][0]];
  const row = document.createElement('li');
  row.setAttribute('aria-label',rule.name+'，'+artwork[rule.actor][0]+'加'+artwork[rule.ingredient][0]+'得到'+label);
  row.dataset.regular = [...regularSlots,'happy','satisfied','starstruck'].includes(rule.actor) &&
    [...regularSlots,'popcorn','roasted'].includes(rule.ingredient) ? 'yes' : 'no';
  const formula = document.createElement('span');
  formula.className = 'formula';
  formula.setAttribute('aria-hidden','true');
  formula.append(atlasIcon(rule.actor, ''), formulaMark('M5 12h14M12 5v14'),
    atlasIcon(rule.ingredient, ''), formulaMark('M3 12h17m-6-6 6 6-6 6'));
  if (kind) {
    const result = atlasIcon(kind, label);
    if (rule.effect === 'grow') result.style.transform = 'scale(1.22)';
    if (rule.effect === 'elongate') result.style.transform = 'scaleY(1.35)';
    formula.append(result);
  } else {
    formula.append(formulaMark('M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 4-2 5-4m2-4c2-3 3-4 5-4h3m-3-3 3 3-3 3'));
  }
  row.append(formula);
  atlasList.append(row);
}
document.querySelector('.atlas-trigger').addEventListener('click', () => {
  releaseDrag();
  atlas.showModal();
});
atlas.querySelector('.atlas-close').addEventListener('click', () => atlas.close());
atlas.addEventListener('click', event => {
  if (event.target !== atlas) return;
  const bounds = atlas.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) atlas.close();
});

if (new URLSearchParams(location.search).get('mode') === 'regular') switchMode(true,true);

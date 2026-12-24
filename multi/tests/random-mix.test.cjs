const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Stub only the page and rendering. Use the game's real Matter world, rules,
// theme selection, collision handler and simulation clock.
function element() {
  const events = {}, children = [], selectors = new Map(), attrs = new Map();
  return {
    events, children, style:{}, dataset:{}, classList:{add(){},remove(){},toggle(){}},
    querySelector(key) {
      if (!selectors.has(key)) selectors.set(key, element());
      return selectors.get(key);
    },
    addEventListener(type, fn) { (events[type] ??= []).push(fn); },
    append(...nodes) { children.push(...nodes); },
    replaceChildren(...nodes) { children.splice(0, children.length, ...nodes); },
    getBoundingClientRect: () => ({width:960, height:430, left:0, top:0, right:960, bottom:430}),
    getContext(){return {scale(){}}}, prepend(){}, focus(){}, setPointerCapture(){}, hasPointerCapture(){return false},
    setAttribute(k,v){attrs.set(k,v)}, getAttribute(k){return attrs.get(k)},
    showModal(){this.open=true}, close(){this.open=false}
  };
}
const document = Object.assign(element(), {createElement:element, createElementNS:element});
document.querySelector('.dive-lives').append(element(), element());
const context = vm.createContext({
  Matter:require('../matter.min.js'), document, window:element(), performance,
  Image:class {}, location:{search:''}, URLSearchParams, matchMedia:()=>({matches:false}),
  requestAnimationFrame(){}, clearTimeout
});
// Repeatable deals and gift contents. Run the scripts shipped in the page, in order.
vm.runInContext(`{
  let seed=431;
  Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
}`,context);
const read = file=>readFileSync(join(__dirname,'..',file),'utf8');
for(const [,file] of read('index.html').matchAll(/<script src="([^"?]+)[^"]*"/g)){
  if(file!=='matter.min.js')vm.runInContext(read(file),context,{filename:file});
}
const game=vm.runInContext(`(()=>{
  draw=()=>{};
  preview.hidden=true;
  gameScreen.hidden=false;
  function clear(){document.querySelector('.clear-trigger').events.click[0]()}
  function tick(frames=120){
    for(let i=0;i<frames;i++)frame(previous+1000/60+.00001);
  }
  function open(id){
    changeSession(true);
    selectTheme();
    themeList.find(t=>(t.lab??t.flag)===id).button.events.click[0]();
    startSelected();
    for(const p of [...pieces.values()])world.remove(p);
  }
  function collidePair(a,b,frames){
    const first=world.spawn(330,180,a),second=world.spawn(354,180,b);
    collide({name:'collisionStart',pairs:[{bodyA:first.body,bodyB:second.body}]});
    tick(frames);
    return [first,second];
  }
  return {open,clear,tick,collidePair,spawn:world.spawn,callShip,themeList,randomKinds,mixMatches,
    reactionKind,baseKinds,inLab,hasLab,hasTheme,regularSlots,
    tray:()=>slots,live:()=>[...pieces.values()],water:()=>reactions.water.mainPool.volume,
    flood:()=>hydro.flood,diving:()=>!!oceanGame,back:()=>changeSession(false),
    refresh:()=>document.querySelector('.refresh-slots').events.click[0](),
    drop:i=>document.querySelector('nav').children[i].onclick()};
})()`,context);

const key=game.reactionKind;
const pool=new Map(game.randomKinds.map(k=>[key(k),k]));
function input(kind){
  // Use the actual dispenser's spelling, especially for symbols with named aliases.
  assert.ok(pool.has(key(kind)), '随机池缺少 '+kind);
  return pool.get(key(kind));
}
function results(){return Array.from(game.live(),p=>key(p.kind))}

test('随机池覆盖十二个模组的材料，每种图标只占一个位置',()=>{
  assert.equal(game.themeList.length,12);
  assert.equal(pool.size,game.randomKinds.length);
  for(const t of game.themeList){
    assert.ok(t.lab===undefined?game.hasTheme(t.flag):game.hasLab(t.lab),t.flag??t.lab);
    for(const k of t.inputs)input(k);
  }
  input('surprised');
});

test('六个按钮可整排刷新和单独投放，投放后只换一个图标',()=>{
  game.clear();
  for(let i=0;i<12;i++){
    const previous=Array.from(game.tray());
    game.refresh();
    const before=Array.from(game.tray());
    assert.ok(before.every(k=>!previous.includes(k)));
    assert.equal(before.length,6);
    assert.equal(new Set(before.map(key)).size,6);
    for(const k of before)assert.equal(input(k),k);
    const index=before.findIndex(k=>!['dish','ufo','🦈','🐳'].includes(k));
    game.drop(index);
    assert.deepEqual(results(),[key(before[index])]);
    const after=Array.from(game.tray());
    assert.deepEqual(after.map((k,i)=>k===before[i]?null:i).filter(i=>i!==null),[index]);
    assert.equal(new Set(after.map(key)).size,6);
    game.clear();
  }
});

test('前三格可抽到整个材料池，第四、五格优先与场内物体配对',()=>{
  game.clear();
  const face=game.spawn(140,210,'slightSmile');
  const bread=game.spawn(620,210,input('🍞'));
  const free=new Set();
  for(let turn=0;turn<320;turn++){
    game.refresh();
    const tray=game.tray();
    tray.slice(0,3).forEach(k=>free.add(k));
    for(const k of tray.slice(3,5))assert.ok(game.mixMatches(k,face)||game.mixMatches(k,bread),k);
    assert.equal(new Set(tray).size,6);
  }
  assert.equal(free.size,pool.size);
});

test('第六格优先接续刚做出的煎蛋，清场后仍可找到互相配对的材料',()=>{
  game.clear();
  if(game.tray().includes(input('🍞')))game.refresh();
  game.collidePair('egg','fire');
  game.spawn(850,200,'slightSmile');
  game.refresh();
  assert.equal(game.tray()[5],input('🍞'));
  game.clear();
  for(let i=0;i<20;i++){
    game.refresh();
    const tray=game.tray();
    const partners=game.randomKinds.filter(k=>tray.slice(0,5).some(kind=>game.mixMatches(k,{kind,contents:[]})));
    if(partners.includes(tray[5]))return;
  }
  assert.fail('空场刷新未找到可组合的材料');
});

test('红虫优先接叶片，吃过红虫的小鸡优先接火焰',()=>{
  game.clear();
  game.collidePair(input('🐛'),input('🍎'));
  const worm=game.live()[0];
  assert.ok(worm.appleFed);
  if(game.tray().includes('🍃'))game.refresh();
  game.refresh();
  assert.equal(game.tray()[5],'🍃');
  const chick=game.spawn(worm.body.position.x+24,worm.body.position.y,'chick');
  game.tick(140);
  assert.equal(chick.redWorms,1);
  if(game.tray().includes('fire'))game.refresh();
  game.refresh();
  assert.equal(game.tray()[5],'fire');
});

test('满级小鸡、已进食两次的鱼、满瓶及冰面下封住的对象不再推荐对应材料',()=>{
  game.clear();
  const chick=game.spawn(120,180,'chick');
  chick.isSquare=true;
  chick.extraMeals=vm.runInContext('squareMealLimit',context);
  assert.ok(!game.mixMatches('corn',chick));
  const fish=game.spawn(320,180,'fish');
  fish.meals=2;
  assert.ok(!game.mixMatches('kelp',fish));
  const jar=game.spawn(480,180,'jar');
  assert.ok(game.mixMatches('sun',jar));
  jar.contents.push('sun');
  assert.ok(!game.mixMatches('rain_cloud',jar));
  const egg=game.spawn(800,180,'egg');
  assert.ok(game.mixMatches('fire',egg));
  vm.runInContext('hydro.ice={trapped:new Map([...pieces.keys()].map(id=>[id,{}]))}',context);
  assert.ok(!game.mixMatches('fire',egg));
  game.refresh();
  game.clear();
});

for(const [name,a,b,result] of [
  ['小鸡','egg','fire','friedEgg'],
  ['水文','fish','fire','fishCake'],
  ['天气','cloud','cloud','tornado'],
  ['鬼魂','ghost','plainPumpkin','pumpkin'],
  ['金钱','slightSmile','dollar','greedy'],
  ['宇宙','👽','🌏','🪐'],
  ['植物','🌷','❤','🌹'],
  ['生态','🍃','🐛','🦋'],
  ['深海','🐚','🐛','🐌'],
  ['情绪','😌','💢','😤'],
  ['面包','🍞','🍳','🥪']
]){
  test('随机模式实际碰撞 · '+name+' '+a+' + '+b,()=>{
    game.clear();
    game.collidePair(input(a),input(b));
    assert.deepEqual(results(),[key(result)]);
  });
}
test('随机模式 · 信号塔飞碟吸走奶牛并吐出牛奶',()=>{
  game.clear();
  game.spawn(330,180,input('cow'));
  game.callShip(0);
  game.tick(350);
  assert.deepEqual(results(),['milk']);
});
test('随机模式保留礼物和星星开出新表情',()=>{
  game.clear();
  // Inspect immediately after unwrapping. A water drop later dissolves into the pool.
  const inputs=game.collidePair(input('gift'),input('star'),45);
  assert.equal(game.live().length,1);
  assert.ok(!inputs.includes(game.live()[0]));
  assert.ok(game.baseKinds.includes(game.live()[0].kind));
});

function addTrash(water,trash){
  for(let i=0;i<4;i++)game.spawn(110+i*180,150,water);
  game.tick(210);
  const initial=game.water();
  assert.ok(initial>0);
  for(let i=0;i<5;i++)game.spawn(90+i*150,393,trash);
  game.tick();
  return initial;
}
test('随机中五份垃圾不涨水、不进入小游戏，常规深海仍可触发',()=>{
  game.clear();
  const level=addTrash(input('💧'),input('💩'));
  assert.equal(game.flood(),0);
  assert.equal(game.diving(),false);
  assert.equal(game.water(),level);
  assert.equal(results().filter(k=>k==='💩').length,5);
  game.open(3);
  try{
    addTrash('💧','💩');
    assert.equal(game.diving(),true);
  }finally{game.back()}
  assert.equal(game.diving(),false);
  assert.equal(game.water(),level);
});

test('切换常规仅启用所选主题，回到随机恢复按钮、场内对象和跨模组反应',()=>{
  game.clear();
  const tray=Array.from(game.tray());
  const item=game.spawn(200,180,input('🍞'));
  game.open('regular');
  try{
    assert.equal(game.inLab(),false);
    assert.equal(game.hasTheme('regular'),true);
    assert.equal(game.hasTheme('space'),false);
    assert.deepEqual(game.tray(),game.regularSlots);
    assert.equal(game.live().length,0);
  }finally{game.back()}
  assert.deepEqual(Array.from(game.tray()),tray);
  assert.equal(game.live()[0],item);
  assert.equal(game.inLab(),true);
  assert.equal(game.hasLab(5),true);
  game.clear();
  game.collidePair(input('egg'),input('fire'));
  const friedEgg=game.live()[0];
  game.spawn(friedEgg.body.position.x,friedEgg.body.position.y-32,input('🍞'));
  game.tick();
  assert.deepEqual(results(),[key('🥪')]);
});

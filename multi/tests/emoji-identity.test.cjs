// Run with node --test tests/emoji-identity.test.cjs. No packages required.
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
    getContext(){return {scale(){}}}, prepend(){}, focus(){},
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
for (const file of ['reaction-core.js','weather.js','lab.js','ocean-game.js','ufo-cargo.js','play.js']) {
  vm.runInContext(readFileSync(join(__dirname,'..',file),'utf8'), context, {filename:file});
}
const game = vm.runInContext(`(()=>{
  draw=()=>{};
  preview.hidden=true;
  gameScreen.hidden=false;
  regular=true;
  function open(...groups) {
    document.querySelector('.clear-trigger').events.click[0]();
    selectTheme();
    for(const id of groups)themeList.find(t=>(t.lab??t.flag)===id).button.events.click[0]();
    startSelected();
    for(const p of [...pieces.values()])world.remove(p);
  }
  function tick(frames=105) {
    for(let i=0;i<frames;i++)frame(previous+1000/60+.00001);
  }
  function touch(p,kind,reverse=false) {
    const other=world.spawn(p.body.position.x+24,p.body.position.y,kind);
    const [a,b]=reverse?[other,p]:[p,other];
    collide({name:'collisionStart',pairs:[{bodyA:a.body,bodyB:b.body}]});
    tick();
  }
  function guide(){
    document.querySelector('.atlas-trigger').events.click[0]();
    return creatorFormulas.filter(e=>!e.row.hidden).map(formulaKey);
  }
  return {open,tick,touch,spawn:world.spawn,emptyJar,advanceSnowfall,reactionKind,sceneRecipe,
    aliases,atlasRules,themeList,weatherBlocked,guide,closeGuide:()=>atlas.close(),
    now:()=>physics.timing.timestamp,live:()=>Array.from(pieces.values()),
    queue:()=>reactions.pendingDrops||[],remove:world.remove,roomForDrop,
    flight:()=>antenna.flight,callShip,foodProducts,burst:world.burstFood,
    drop:kind=>document.querySelector('nav').children[slots.indexOf(kind)].onclick()};
})()`, context);

for (const reverse of [false, true]) {
  const order = reverse ? '材料先碰到主体' : '主体先碰到材料';
  test('三明治和烤鸡产生的开心脸都能继续吃烤鸡 · '+order, () => {
    game.open('regular',5);
    for (const [x,meal] of [[220,'🥪'],[720,'roasted']]) {
      const face=game.spawn(x,180,'hungry');
      game.touch(face,meal,reverse);
      assert.equal(game.reactionKind(face.kind),'happy');
      game.touch(face,'roasted',reverse);
      assert.equal(game.reactionKind(face.kind),'satisfied');
    }
  });
  test('地球加火生成的太阳能装瓶，晴天能改变两种泪脸 · '+order, () => {
    game.open(0,'weather',4);
    const sun=game.spawn(200,180,'🌏');
    game.touch(sun,'fire',reverse);
    assert.equal(game.reactionKind(sun.kind),'sun');
    const jar=game.spawn(sun.body.position.x+45,370,'jar');
    game.tick();
    assert.equal(jar.contents[0],'sun');
    const faces=['😢','teary'].map((kind,i)=>game.spawn(420+i*250,200,kind));
    game.emptyJar(jar);
    game.tick(220);
    for(const p of faces)assert.equal(game.reactionKind(p.kind),'happy');
  });
  test('冰冻后再覆盖成雪人，两次遇火还原原来的脸 · '+order, () => {
    game.open('weather',4);
    const p=game.spawn(400,180,'😢');
    game.touch(p,'🧊',reverse);
    assert.equal(p.beforeFreeze,'😢');
    game.advanceSnowfall({age:1000,hits:new Set(),snowDue:new Map([[p.body.id,500]])});
    game.tick();
    assert.equal(p.kind,'snowman');
    game.touch(p,'🔥',reverse);
    assert.equal(game.reactionKind(p.kind),'frozen');
    game.touch(p,'🔥',reverse);
    assert.equal(p.kind,'😢');
    assert.equal(p.beforeFreeze,undefined);
    assert.equal(p.snowFace,undefined);
  });
}

test('跨模组喂食保留红虫标记，普通虫和红虫仍然不同', () => {
  for(const kind of ['🐛','caterpillar']){
    game.open('regular',2);
    const worm=game.spawn(450,180,kind);
    game.touch(worm,'🍎');
    assert.equal(worm.appleFed,true);
    const chick=game.spawn(worm.body.position.x+32,390,'chick');
    game.tick();
    assert.equal(chick.redWorms,1);
    game.touch(chick,kind);
    assert.equal(chick.redWorms,1);
    assert.equal(chick.radius,88);
  }
});

test('满载时拒绝新投放，保留瓶子和所有物体，空位优先给排队产物', () => {
  game.open('regular','weather');
  const jar=game.spawn(120,200,'jar');
  jar.contents=['sun'];
  const eggs=Array.from({length:53},(_,i)=>game.spawn(45+(i%16)*55,50+Math.floor(i/16)*59,'egg'));
  const chick=game.spawn(880,280,'chick',55);
  chick.redWorms=1;
  const ids=game.live().map(p=>p.body.id);
  game.drop('chick');
  assert.deepEqual(game.live().map(p=>p.body.id),ids);
  assert.equal(jar.contents[0],'sun');
  game.burst(chick,'roasted');
  assert.equal(game.live().length,55);
  assert.equal(game.queue().length,2);
  for(const egg of eggs.slice(0,2)){game.remove(egg);game.tick(1)}
  assert.equal(game.queue().length,0);
  assert.equal(game.live().filter(p=>p.kind==='roasted').length,2);
  assert.equal(game.live().filter(p=>p.kind==='chili').length,1);
  assert.equal(game.live().length,55);
  game.remove(eggs[2]);
  assert.equal(game.roomForDrop(),true);
});

test('图鉴冻结飞碟和场内计时，关闭后按体型、红虫数吐出全部产物', () => {
  game.open('space','regular',2);
  const chick=game.spawn(180,260,'chick',55);
  chick.redWorms=1;
  game.spawn(790,260,'fire');
  game.callShip(0);
  game.tick(140);
  assert.equal(game.flight().cargo.length,2);
  const time=game.now();
  game.guide();
  game.tick(60*100);
  assert.equal(game.now(),time);
  assert.equal(game.flight().released,0);
  game.closeGuide();
  game.tick(320);
  assert.equal(game.flight(),null);
  assert.equal(game.live().map(p=>p.kind).sort().join(','),'chili,roasted,roasted');
});

test('舱内识别跨模组食谱，仍保留未配对物品的单独变换', () => {
  game.open('space',5);
  game.spawn(120,220,'🍞');
  game.spawn(470,220,'friedEgg');
  game.spawn(790,220,'cow');
  game.callShip(0);
  game.tick(440);
  assert.equal(game.live().map(p=>p.kind).sort().join(','),'milk,🥪');
});

test('植物与生态共用配方只显示一次，单选情绪时不显示火触水', () => {
  game.open(1,2);
  const keys=game.guide();
  assert.equal(new Set(keys).size,keys.length);
  assert.equal(keys.filter(key=>key==='|seedling|water|→|tulip|kelp').length,1);
  assert.equal(keys.filter(key=>key==='|sun|tulip|→|🌻').length,1);
  game.closeGuide();
  game.open(4);
  assert.ok(!game.guide().some(key=>key.startsWith('pool|fire|')));
  game.closeGuide();
});

test('单选生态可投放全部材料，图鉴只列出四条实际可触发的蜗牛和乌龟配方', () => {
  game.open(2);
  for(const kind of '🐌🐢⚡🚀🌙')game.drop(kind);
  assert.equal(game.live().map(p=>p.kind).join(''),'🐌🐢⚡🚀🌙');
  const keys=game.guide().filter(key=>/snail|turtle/.test(key));
  game.closeGuide();
  assert.deepEqual(Array.from(keys).sort(),[
    '|lightning|snail|→|snail','|lightning|turtle|→|turtle','|moon|turtle|→|zzz','|rocket|snail|→|thrust'
  ]);
  assert.ok(!game.sceneRecipe('🐢','🚀'));
  assert.ok(!game.sceneRecipe('🐌','🌙'));
});

test('生态的闪电加速、火箭升空和月亮入睡沿用原有时长，结束后保留动物', () => {
  for(const [kind,item,effect,duration] of [
    ['🐌','⚡','dash',2400],['🐢','⚡','dash',2000],['🐌','🚀','thrust',1050],['🐢','🌙','sleep',760]
  ]){
    game.open(2);
    const animal=game.spawn(240,250,kind);
    game.spawn(265,250,item);
    game.tick(6);
    assert.equal(animal.reaction.rule.effect,effect);
    assert.equal(animal.reaction.rule.duration,duration);
    if(effect==='dash')assert.ok(animal.body.speed>15);
    if(effect==='thrust')assert.ok(animal.body.velocity.y < -12);
    game.tick(165);
    assert.equal(game.live().length,1);
    assert.equal(game.live()[0],animal);
    assert.equal(animal.kind,kind);
    assert.ok(!animal.reaction);
    if(effect==='sleep')assert.ok(animal.sleepRemaining>57000 && animal.sleepRemaining<59000);
  }
});

test('深海与太空混搭时，贝壳和虫合成的蜗牛也能搭火箭', () => {
  game.open(3,0);
  const shell=game.spawn(240,250,'🐚');
  game.touch(shell,'🐛');
  assert.equal(shell.kind,'🐌');
  game.spawn(shell.body.position.x+24,shell.body.position.y,'🚀');
  game.tick(6);
  assert.equal(shell.reaction.rule.effect,'thrust');
  assert.ok(shell.body.velocity.y<0);
});

test('外星人和地球合成环状行星，开启银河才绕太阳公转，关闭后落地', () => {
  game.open(0);
  const planet=game.spawn(340,195,'👽');
  game.touch(planet,'🌏');
  assert.equal(planet.kind,'🪐');
  const sun=game.spawn(planet.body.position.x+120,planet.body.position.y,'☀');
  game.tick(30);
  assert.ok(!planet.orbit);
  game.touch(game.spawn(95,175,'🐄'),'⭐');
  const sides=new Set();
  for(let i=0;i<24;i++){
    game.tick(20);
    assert.equal(planet.orbit?.center,sun);
    const {x,y}=planet.body.position;
    sides.add((x>sun.body.position.x?1:0)+(y>sun.body.position.y?2:0));
  }
  assert.equal(sides.size,4);
  assert.ok(game.guide().includes('|sun|🌌|🪐|→'));
  game.closeGuide();
  document.querySelector('.galaxy-close').events.click[0]();
  game.tick(180);
  assert.ok(!planet.orbit);
  assert.ok(planet.body.position.y>390);
});

test('混搭天气瓶时，环状行星与地球共享太阳的五个轨道位置', () => {
  game.open(0,'weather');
  game.touch(game.spawn(80,165,'🐄'),'⭐');
  const sun=game.spawn(480,215,'sun');
  const earths=Array.from({length:5},(_,i)=>{
    const angle=i*2*Math.PI/5;
    return game.spawn(480+155*Math.cos(angle),215+155*Math.sin(angle),'🌏');
  });
  const planet=game.spawn(555,215,'🪐',35);
  game.tick(8);
  assert.ok(earths.every(p=>p.orbit?.center===sun));
  assert.ok(!planet.orbit);
  game.remove(earths[0]);
  game.tick(6);
  assert.equal(planet.orbit?.center,sun);
  assert.equal(sun.orbitGlow.count,5);
});

test('所有可选模组组合中，同一素材的别名能查到相同配方，且主体对应实际物体', () => {
  const {reactionKind,sceneRecipe,weatherBlocked}=game;
  const variants=new Map();
  for(const [alias,key] of game.aliases){
    if(!variants.has(key))variants.set(key,[key]);
    variants.get(key).push(alias);
  }
  const pairs=new Map();
  for(const rule of game.atlasRules){
    const a=reactionKind(rule.actor),b=reactionKind(rule.ingredient);
    if(variants.has(a)||variants.has(b))pairs.set(a+'|'+b,[a,b]);
  }
  function signature(x,y){
    const r=sceneRecipe(x,y);
    if(!r)return '';
    assert.ok(r.actor===x||r.actor===y);
    return [reactionKind(r.actor),reactionKind(r.ingredient),reactionKind(r.result),
      r.effect,r.duration,r.group,!!weatherBlocked(r)].join('|');
  }
  const ids=game.themeList.map(t=>t.lab??t.flag);
  function visit(groups,start){
    if(groups.length){
      game.open(...groups);
      for(const [a,b] of pairs.values()){
        const expected=signature(a,b);
        for(const x of variants.get(a)??[a])for(const y of variants.get(b)??[b]){
          assert.equal(signature(x,y),expected);
          assert.equal(signature(y,x),expected);
        }
      }
    }
    if(groups.length<3)for(let i=start;i<ids.length;i++)visit([...groups,ids[i]],i+1);
  }
  visit([],0);
});

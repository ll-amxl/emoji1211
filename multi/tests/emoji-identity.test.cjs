// Run with node --test tests/emoji-identity.test.cjs. No packages required.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Stub only the page and rendering. Use the game's real Matter world, rules,
// theme selection, collision handler and simulation clock.
function element() {
  const events = {}, children = [], selectors = new Map();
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
    getContext(){return {scale(){}}}, setAttribute(){}, prepend(){}, focus(){}, close(){}
  };
}
const document = Object.assign(element(), {createElement:element, createElementNS:element});
document.querySelector('.dive-lives').append(element(), element());
const context = vm.createContext({
  Matter:require('../matter.min.js'), document, window:element(), performance,
  Image:class {}, location:{search:''}, URLSearchParams, matchMedia:()=>({matches:false}),
  requestAnimationFrame(){}, clearTimeout
});
for (const file of ['reaction-core.js','weather.js','lab.js','ocean-game.js','play.js']) {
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
  return {open,tick,touch,spawn:world.spawn,emptyJar,advanceSnowfall,reactionKind,sceneRecipe,
    aliases,atlasRules,themeList,weatherBlocked};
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

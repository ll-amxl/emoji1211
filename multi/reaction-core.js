const modules={"matter-js":Matter};
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initialSettings = exports.settingsSchema = exports.shakeDuration = exports.dropInterval = exports.hatchThickness = exports.hatchEnd = exports.hatchX = exports.hatchMotionMs = exports.hatchInset = exports.trayEnd = exports.trayX = exports.groundY = exports.inletY = exports.roofY = exports.roomHorizon = exports.roomBaseline = exports.roomScale = exports.room = exports.lid = exports.machineCamera = exports.arena = exports.cabinet = exports.exhibit = void 0;
exports.exhibit = { width: 1920, height: 1080 };
exports.cabinet = {
    x: 680, y: 201, width: 560, height: 780,
    chamber: { x: 60, y: 152, width: 960, height: 430 },
    tray: { x: 211, y: 522, width: 138, height: 171 },
};
exports.arena = { width: exports.cabinet.chamber.width, height: exports.cabinet.chamber.height, radius: 22 };
exports.machineCamera = { top: 78, framingWidth: 595, framingHeight: 670 };
exports.lid = { seam: 115, angle: 12 * Math.PI / 180 };
exports.room = {
    floor: exports.cabinet.y + exports.cabinet.height,
    left: -exports.cabinet.x - exports.cabinet.chamber.x + 3,
    right: exports.exhibit.width - exports.cabinet.x - exports.cabinet.chamber.x - 3,
};
const roomScale = (width, height) => Math.min(width / 1320, height / exports.exhibit.height);
exports.roomScale = roomScale;
const roomBaseline = (height) => height * 0.87;
exports.roomBaseline = roomBaseline;
const roomHorizon = (width, height) => (0, exports.roomBaseline)(height) - 120 * (0, exports.roomScale)(width, height);
exports.roomHorizon = roomHorizon;
exports.roofY = exports.lid.seam - exports.cabinet.chamber.y;
exports.inletY = exports.machineCamera.top - exports.cabinet.chamber.y;
exports.groundY = exports.room.floor - exports.cabinet.y - exports.cabinet.chamber.y;
exports.trayX = exports.cabinet.tray.x - exports.cabinet.chamber.x;
exports.trayEnd = exports.trayX + exports.cabinet.tray.width;
exports.hatchInset = exports.cabinet.tray.width * (1 - 2 / 3 * 0.8) / 2;
exports.hatchMotionMs = 260;
exports.hatchX = exports.trayX + exports.hatchInset;
exports.hatchEnd = exports.trayEnd - exports.hatchInset;
exports.hatchThickness = 13;
exports.dropInterval = 300;
exports.shakeDuration = 3000;
exports.settingsSchema = {
    gravity: { label: '重力', initial: 1, min: 0, max: 2, step: 0.05 },
    restitution: { label: '弹性', initial: 0.68, min: 0, max: 0.95, step: 0.01 },
    friction: { label: '摩擦力', initial: 0.08, min: 0, max: 0.6, step: 0.01 },
    maxEmoji: { label: '投放上限', initial: 500, min: 10, max: 500, step: 1 },
    smoothing: { label: '光标平滑', initial: 0.25, min: 0, max: 0.9, step: 0.05 },
    grabRange: { label: '抓取容差（场景单位）', initial: 15, min: 0, max: 45, step: 1 },
    reactionCooldown: { label: '反应冷却（毫秒）', initial: 600, min: 0, max: 3000, step: 50 },
};
exports.initialSettings = Object.fromEntries(Object.entries(exports.settingsSchema).map(([key, entry]) => [key, entry.initial]));

})(modules["core/config"]={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.baseKinds = exports.emojiKinds = exports.catalog = exports.artwork = void 0;
exports.randomKind = randomKind;
// The appearance of archived stickers is resolved separately from the dispenser pool.
const base = {
    lollipop: ['棒棒糖','1f36d'], chocolate: ['巧克力','1f36b'],
    ghost: ['鬼魂','1f47b'], candy: ['糖果','1f36c'], pumpkin: ['南瓜灯','1f383'], flashlight: ['手电筒','1f526'],
    money: ['钱袋','1f4b0'], greedy: ['爱钱黄豆','1f911'],
    nothing: ['无','1f21a'], dollar: ['美元纸钞','1f4b5'], flyingMoney: ['钱飞走','1f4b8'],
    corn: ['玉米', '1f33d'], hungry: ['饥饿黄豆', '1f641'],
    surprised: ['惊讶脸', '1f62e'],
    chick: ['小鸡', '1f425'], caterpillar: ['虫子', '1f41b'], moon: ['月亮', '1f319'],
    turtle: ['乌龟', '1f422'], lightning: ['闪电', '26a1'], cat: ['小猫', '1f431'],
    fish: ['小鱼', '1f41f'], angry: ['生气脸', '1f621'], heart: ['爱心', '2764'],
    crying: ['哭泣脸', '1f62d'], sun: ['太阳', '2600'], seedling: ['嫩芽', '1f331'],
    water: ['水滴', '1f4a7'], rain_cloud: ['雨云', '1f327'], star: ['星星', '2b50'],
    fire: ['火焰', '1f525'], snail: ['蜗牛', '1f40c'], rocket: ['火箭', '1f680'],
    ice: ['冰块', '1f9ca'], gift: ['礼物', '1f381'], bucket: ['铁桶', '1faa3'],
};
const derived = {
    loved:['爱心环绕脸','1f970'], overheated:['热脸','1f975'], teary:['流泪脸','1f622'],
    frozen: ['冻僵脸','1f976'], calm: ['冷静脸','1f60c'],
    fishCake: ['鱼板','1f365'], rider: ['骑手','1f3c7'],
    scream: ['惊恐脸','1f631'], puff: ['烟雾','1f4a8'],
    startledCat: ['炸毛猫','1f640'], angel: ['天使笑脸','1f607'],
    plainPumpkin: ['普通南瓜','plain-pumpkin'],
    popcorn: ['爆米花', '1f37f'],
    satisfied: ['满足黄豆', '1f60b'], starstruck: ['星星眼黄豆', '1f929'],
    roasted: ['烤鸡', '1f357'], chili: ['辣椒', '1f336'],
    heart_eyes_cat: ['爱心眼猫', '1f63b'], smiling: ['微笑脸', '1f60a'], happy: ['开心脸', '1f604'],
    tulip: ['郁金香', '1f337'], rainbow: ['彩虹', '1f308'], broken_heart: ['破碎爱心', '1f494'],
};
const archive = {
    tap: ['轻点', '1f446'],
    friedEgg: ['煎蛋', '1f373'], hatchingChick: ['破壳小鸡', '1f423'],
    rock:['岩石','1faa8'], snowfall:['降雪','1f328'],
    snowman:['雪人','26c4'], blast:['爆炸','1f4a5'],
    kelp: ['海带', '1f33f'],
    rod: ['鱼竿', 'rod-body'],
    jar: ['天气瓶', '1fad9'], tornado: ['龙卷风', '1f32a'],
    milk: ['牛奶', '1f95b'],
    ox: ['普通牛', '1f402'],
    horse: ['马头', '1f434'], zebra: ['斑马头', '1f993'],
    slightSmile: ['微笑', '1f642'], alien: ['外星人', '1f47d'], robot: ['机器人', '1f916'],
    dish: ['卫星天线', '1f4e1'], ufo: ['飞碟', '1f6f8'], cow: ['奶牛', '1f404'], egg: ['鸡蛋', '1f95a'],
    chicken: base.chick, worm: base.caterpillar, sad: base.crying, smile: derived.smiling,
    dog: ['小狗', '1f436'], rabbit: ['兔子', '1f430'], panda: ['熊猫', '1f43c'], frog: ['青蛙', '1f438'],
    butterfly: ['蝴蝶', '1f98b'], flower: ['小花', '1f338'], cloud: ['云朵', '2601'],
    snowflake: ['雪花', '2744'],
};
for (const kind of ['tornado','rain_cloud','snowfall','sun']) {
    const [label,file] = archive[kind] || base[kind];
    archive['jar_'+kind] = [kind==='sun'?'晴天瓶':label+'瓶','jar-'+file];
}
exports.artwork = { ...base, ...derived, ...archive };
exports.sweets = ['candy','lollipop','chocolate'];
exports.catalog = Object.fromEntries(Object.entries(exports.artwork).map(([id, [name]]) => [id, name]));
exports.emojiKinds = Object.keys(exports.artwork);
exports.baseKinds = Object.keys(base);
function randomKind() {
    return exports.baseKinds[Math.floor(Math.random() * exports.baseKinds.length)];
}

})(modules["emoji/catalog"]={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.flowerHeight = void 0;
const config_1 = modules["core/config"];
// A long stem folds when it reaches the available glass height.
const flowerHeight = (waterings, compact = false) => {
    const available = compact ? config_1.cabinet.tray.height : config_1.arena.height - config_1.roofY;
    return Math.min((available - 12) / (config_1.arena.radius * 2), waterings>0 ? 1.4 : 1);
};
exports.flowerHeight = flowerHeight;

})(modules["emoji/flower"]={});
(function(exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resizeBody = resizeBody;
const matter_js_1 = __importDefault(modules["matter-js"]);
const { Body } = matter_js_1.default;
function resizeBody(body, x, y) {
    // Matter gives held bodies infinite density. Resize their dynamic shape before restoring the hold.
    const held = body.isStatic;
    if (held)
        Body.setStatic(body, false);
    const angle = body.angle;
    Body.setAngle(body, 0);
    Body.scale(body, x, y);
    Body.setAngle(body, angle);
    if (held)
        Body.setStatic(body, true);
}

})(modules["physics/resizeBody"]={});
(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findRecipe = exports.stateKeys = exports.reactionRules = void 0;
const { catalog,artwork } = modules["emoji/catalog"];
const yellowFaces = ['hungry','angry','crying','frozen','surprised','smiling','happy','satisfied','starstruck','calm','slightSmile','greedy','scream','angel','loved','overheated','teary'];
exports.yellowFaces = new Set(yellowFaces);
// First contact may pass through one intermediate face. The intermediate
// always advances to the same endpoint, which has no recipe for that item.
const hotFaces=new Set([...'😡😤🥵']);
const unhappy=new Set([...'🙁😡😤😢😭🥶🥵😱🤮']);
const coolDown=face=>hotFaces.has(face)?'😌':null;
const feedingPaths={
    '🧊':['🥶',coolDown], '❄':['🥶',coolDown],
    '🔥':['😡',face=>face==='🥶'?'🙂':null],
    '❤':['🥰',face=>hotFaces.has(face)?'😌':['😌','😊','😍'].includes(face)?null:'😊'],
    '💧':['😭',()=> '😢'],
    '🍗':['😋',face=>unhappy.has(face)?'😄':null],
    '🍿':['🤩',face=>unhappy.has(face)?'😄':null],
    '☀':['🥵',face=>['😭','😢'].includes(face)?'😄':null],
    '🍄':['🤮'], '🌙':['😴'], '🍯':['😋'], '🌹':['😍'], '🎈':['🥳']
};
// Baked mains follow the roast's two steps, desserts follow popcorn's.
for(const food of '🥖🥐🥪🍔🍕')feedingPaths[food]=feedingPaths['🍗'];
for(const food of '🥧🍩')feedingPaths[food]=feedingPaths['🍿'];
exports.faceStep=(face,item)=>{
    if(face==='🥵' && (item==='💧'||item==='🥛'))return '😌';
    const path=feedingPaths[item];
    if(!path || face===path[0])return;
    const first=path[1]?.(face);
    return first && first!==face ? first : path[0];
};
const glyph=kind=>String.fromCodePoint(parseInt(artwork[kind][1],16));
const faceKeys=new Map(yellowFaces.map(kind=>[glyph(kind),kind]));
exports.yellowFaceGlyphs=[...faceKeys.keys()];
const feedingRules=[];
for(const actor of yellowFaces){
    for(const ingredient of ['ice','snowflake','fire','heart','water','milk','sun','roasted','popcorn']){
        const next=exports.faceStep(glyph(actor),glyph(ingredient));
        if(!next)continue;
        const result=faceKeys.get(next);
        if(actor==='overheated' && (ingredient==='water'||ingredient==='milk')){
            const milk=ingredient==='milk';
            feedingRules.push({actor,ingredient,result,relief:true,effect:milk?'drink':'cool',
                duration:milk?860:720,name:milk?'热脸喝牛奶恢复平静':'热脸遇水恢复平静'});
            continue;
        }
        const effect=ingredient==='fire' ? (actor==='frozen'?'thaw':'temper') :
            ingredient==='ice'||ingredient==='snowflake' ? (result==='frozen'?'freeze':'cool') :
            ingredient==='roasted'||ingredient==='popcorn'?'eat':ingredient==='heart'?'soothe':'brighten';
        feedingRules.push({actor,ingredient,result,effect,duration:720,name:catalog[actor]+'遇到'+catalog[ingredient]});
    }
}
exports.reactionRules = [
    ...feedingRules,
    {actor:'snowman',ingredient:'snowflake',result:'snowman',effect:'snowGrow',weather:true,duration:700,name:'雪人积雪长大'},
    ...yellowFaces.map(ingredient=>({
        actor:'horse',ingredient,effect:'mount',duration:580,result:'rider',name:'骑马离场'
    })),
    {actor:'fish',ingredient:'fire',effect:'fry',duration:760,result:'fishCake',name:'烤鱼板'},
    {actor:'cat',ingredient:'fishCake',effect:'eat',duration:660,result:'heart_eyes_cat',name:'猫咪吃鱼板'},
    {actor:'cat',ingredient:'ghost',effect:'scare',duration:660,result:'startledCat',name:'猫咪炸毛'},
    {actor:'heart_eyes_cat',ingredient:'ghost',effect:'scare',duration:660,result:'startledCat',name:'爱心眼猫受惊'},
    {actor:'seedling',ingredient:'rain_cloud',effect:'bloom',duration:820,result:'tulip',aquatic:'kelp',name:'雨中开花'},
    {actor:'tulip',ingredient:'rain_cloud',effect:'elongate',duration:720,name:'雨中长高'},
    ...[
        ['cloud','water','rain_cloud'], ['cloud','snowflake','snowfall'],
        ['cloud','cloud','tornado'],
        ['water','sun','cloud'],
        ['snowflake','sun','water'], ['snowflake','snowflake','snowman'],
        ['snowman','sun','water'], ['lightning','lightning','blast'], ['sun','fire','blast']
    ].map(([actor,ingredient,result])=>({actor,ingredient,result,weather:true,
        effect:'brighten',duration:530,name:'天气合成'})),
    ...[
        ['fire','water','cloud','steam','水汽升腾'],
        ['fire','rain_cloud','cloud','steam','雨水灭火'],
        ['snowflake','fire','water','liquefy','雪花融化'],
        ['snowman','fire','water','liquefy','雪人融化'],
        ['snowfall','fire','rain_cloud','liquefy','降雪转雨'],
        ['ice','fire','water','liquefy','冰块融化'],
    ].map(([actor,ingredient,result,effect,name])=>({actor,ingredient,result,effect,name,
        thermal:true,weather:true,duration:effect==='steam'?690:760})),
    { actor:'slightSmile', ingredient:'ghost', effect:'scare', duration:510, result:'scream', name:'被鬼吓到' },
    { actor:'slightSmile', ingredient:'scream', effect:'scare', duration:510, result:'scream', name:'惊吓传染' },
    ...modules['emoji/catalog'].sweets.flatMap(ingredient=>[
        { actor:'scream', ingredient, effect:'eat', duration:640, result:'slightSmile', name:'糖果安抚' },
        { actor:'ghost', ingredient, effect:'eat', duration:640, result:'happy', name:'不给糖就捣蛋' },
    ]),
    { actor:'pumpkin', ingredient:'ghost', effect:'pumpkinBurst', duration:690, result:'ghost', name:'南瓜放出两只鬼' },
    ...modules['emoji/catalog'].sweets.map(ingredient=>({
        actor:'pumpkin', ingredient, effect:'pumpkinBurst', duration:690, result:ingredient, name:'南瓜爆出两份'+catalog[ingredient]
    })),
    { actor:'ghost', ingredient:'flashlight', effect:'dispel', duration:620, result:'puff', name:'灯光驱散鬼魂' },
    { actor:'money', ingredient:'nothing', effect:'break', duration:620, result:'flyingMoney', name:'钱飞走了' },
    { actor:'dollar', ingredient:'nothing', effect:'break', duration:620, result:'flyingMoney', name:'美元飞走了' },
    { actor:'greedy', ingredient:'flyingMoney', effect:'chase', duration:540, result:'satisfied', name:'追到飞钱，心满意足' },
    { actor:'greedy', ingredient:'money', effect:'eat', duration:680, result:'starstruck', name:'一夜暴富' },
    { actor:'greedy', ingredient:'nothing', effect:'break', duration:700, result:'crying', name:'两手空空' },
    ...['slightSmile','crying','teary'].flatMap(actor=>['money','dollar'].map(ingredient=>({
        actor,ingredient,effect:'brighten',duration:650,result:'greedy',name:'见钱眼开'
    }))),
    { actor: 'chick', ingredient: 'corn', effect: 'grow', duration: 900, name: '小鸡吃玉米' },
    { actor: 'corn', ingredient: 'fire', effect: 'roast', duration: 820, result: 'popcorn', name: '玉米爆花' },
    { actor: 'chick', ingredient: 'fire', effect: 'roast', duration: 820, result: 'roasted', name: '小鸡变烤鸡' },
    { actor: 'chick', ingredient: 'caterpillar', effect: 'grow', duration: 900, name: '小鸡吃虫' },
    { actor: 'chick', ingredient: 'moon', effect: 'sleep', duration: 760, name: '小鸡睡觉' },
    { actor: 'turtle', ingredient: 'lightning', effect: 'dash', duration: 2000, name: '闪电乌龟' },
    { actor:'snail', ingredient:'lightning', effect:'dash', duration:2400, name:'闪电蜗牛' },
    { actor: 'cat', ingredient: 'fish', effect: 'chase', duration: 650, result: 'heart_eyes_cat', name: '猫咪开饭' },
    { actor: 'cat', ingredient: 'milk', effect: 'drink', duration: 860, result: 'heart_eyes_cat', name: '猫咪喝牛奶' },
    { actor: 'egg', ingredient: 'fire', effect: 'fry', duration: 760, result: 'friedEgg', name: '煎鸡蛋' },
    { actor: 'egg', ingredient: 'sun', effect: 'hatch', duration: 1080, result: 'hatchingChick', name: '阳光孵蛋' },
    { actor: 'seedling', ingredient: 'water', effect: 'bloom', duration: 820, result: 'tulip', aquatic:'kelp', name: '植物生长' },
    { actor: 'tulip', ingredient: 'water', effect: 'elongate', duration: 650, name: '郁金香长高' },
    { actor: 'rain_cloud', ingredient: 'sun', effect: 'rainbow', duration: 1050, result: 'rainbow', name: '彩虹诞生' },
    { actor: 'snail', ingredient: 'rocket', effect: 'thrust', duration: 1050, name: '火箭蜗牛' },
    { actor: 'heart', ingredient: 'lightning', effect: 'break', duration: 680, result: 'broken_heart', name: '心碎瞬间' },
    { actor: 'gift', ingredient: 'star', effect: 'unwrap', duration: 720, name: '惊喜礼物' },
];
exports.stateKeys = exports.reactionRules.map(rule => rule.effect);
exports.squareMealLimit = 4;
// Waiting worms can approach, but the final movement into the beak belongs to their own growth step.
exports.approachProgress = worm => Math.min(1, Math.max(0,worm.elapsed)/260)*0.48;
exports.isFullChick = piece => piece.isSquare && piece.extraMeals >= exports.squareMealLimit;
// Index both orders once. Ordinary contacts are common in a full machine.
const contacts = new Map();
for (const rule of exports.reactionRules) {
    for (const [a, b] of [[rule.actor, rule.ingredient], [rule.ingredient, rule.actor]]) {
        let row = contacts.get(a);
        if (!row)
            contacts.set(a, row = new Map());
        row.set(b, rule);
    }
}
const findRecipe = (a, b) => contacts.get(a)?.get(b);
exports.findRecipe = findRecipe;

})(modules["reactions/ReactionRules"]={});
(function(exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Meltwater = void 0;
const matter_js_1 = __importDefault(modules["matter-js"]);
const config_1 = modules["core/config"];
const resizeBody_1 = modules["physics/resizeBody"];
const portion = config_1.cabinet.tray.width * config_1.cabinet.tray.height * 2 / 3;
const bucketCapacity = config_1.arena.width * config_1.arena.height * .15;
const floating = new Set(['ice', 'seedling']);
const trayBottom = config_1.arena.height + config_1.cabinet.tray.height;
const maxDroplets = 180;
const gravity = 0.0019;
// Settled particles share adjacent columns so the surface reads as a continuous pool.
class WaterPool {
    constructor(left, bottom, width, maxDepth, columns = Math.ceil(width / 15)) {
        this.left = left;
        this.bottom = bottom;
        this.maxDepth = maxDepth;
        this.volume = 0;
        this.incoming = 0;
        this.cells = new Float64Array(columns);
        this.width = width / this.cells.length;
    }
    get right() { return this.left + this.cells.length * this.width; }
    get capacity() { return this.width * this.cells.length * this.maxDepth; }
    column(x) {
        return Math.max(0, Math.min(this.cells.length - 1, Math.floor((x - this.left) / this.width)));
    }
    surface(x) {
        return this.bottom - this.depth(this.column(x));
    }
    depth(index) {
        return Math.min(this.maxDepth, this.cells[index] / this.width);
    }
    add(amount, x) {
        this.volume += amount;
        if (x === undefined) {
            for (let i = 0; i < this.cells.length; i++)
                this.cells[i] += amount / this.cells.length;
        }
        else {
            this.cells[this.column(x)] += amount;
        }
    }
    take(x, limit) {
        const center = this.column(x);
        let taken = 0;
        for (let offset = 0; offset < 2 * this.cells.length - 1 && taken < limit; offset++) {
            const index = center + (offset % 2 ? 1 : -1) * Math.ceil(offset / 2);
            if (index < 0 || index >= this.cells.length)
                continue;
            const part = Math.min(limit - taken, this.cells[index]);
            this.cells[index] -= part;
            taken += part;
        }
        this.volume -= taken;
        return taken;
    }
    spreadOnFloor(delta) {
        this.settle(delta);
        const remaining = Math.exp(-delta / 680);
        for (let i = 0; i < this.cells.length; i++)
            this.cells[i] *= remaining;
        this.volume *= remaining;
    }
    slosh(tilt) {
        if (tilt === 0)
            return;
        const direction = Math.sign(tilt);
        const first = direction > 0 ? this.cells.length - 2 : 1;
        for (let i = first; i >= 0 && i < this.cells.length - (direction > 0 ? 1 : 0); i -= direction) {
            if (i + direction < 0)
                break;
            const transfer = this.cells[i] * Math.abs(tilt);
            this.cells[i] -= transfer;
            this.cells[i + direction] += transfer;
        }
    }
    settle(delta) {
        const rate = Math.min(0.23, delta * 0.024);
        for (let index = 0; index < this.cells.length - 1; index++) {
            const move = (this.cells[index] - this.cells[index + 1]) * rate;
            this.cells[index] -= move;
            this.cells[index + 1] += move;
        }
    }
}
class Meltwater {
    constructor() {
        // All game modes share one horizontal reservoir. Only the tray and floor spread locally.
        this.mainPool = new WaterPool(0, config_1.arena.height, config_1.arena.width, config_1.arena.height - config_1.roofY, 1);
        this.trayPool = new WaterPool(config_1.trayX, trayBottom, config_1.cabinet.tray.width, config_1.cabinet.tray.height);
        this.outside = [];
        this.shakeSpray = 0;
        this.carried = new WeakMap();
        this.bucketCapacity = bucketCapacity;
        this.contact = new WeakMap();
        this.droplets = [];
    }
    get chamber() { return this.mainPool.volume; }
    get tray() { return this.trayPool.volume; }
    get pools() { return [this.mainPool, this.trayPool, ...this.outside]; }
    poolAt(x, y, retained) {
        if (retained || (x >= config_1.trayX && x <= this.trayPool.right && y >= config_1.arena.height && y <= trayBottom)) {
            return this.trayPool;
        }
        if (x >= 0 && x <= config_1.arena.width && y >= config_1.roofY && y <= config_1.arena.height)
            return this.mainPool;
        return this.outside.find(pool => x >= pool.left && x <= pool.right);
    }
    floorPool(x) {
        const existing = this.outside.find(pool => x >= pool.left && x <= pool.right);
        if (existing)
            return existing;
        const pool = new WaterPool(x - 115, config_1.groundY, 230, 74);
        this.outside.push(pool);
        return pool;
    }
    add(x, y, retained) {
        const pool = this.poolAt(x, y, retained) ?? this.floorPool(x);
        if (pool === this.trayPool) {
            const available = Math.max(0, pool.capacity - pool.volume - pool.incoming);
            pool.add(Math.min(portion, available));
            this.mainPool.add(Math.max(0, portion - available));
        }
        else {
            pool.add(portion);
        }
        const splash = pool.take(x, Math.min(160, pool.volume * 0.08));
        for (let i = 0; i < 8; i++) {
            const start = Math.min(y, pool.surface(x) - 2);
            this.launch(pool, x, start, splash / 8, (Math.random() - 0.5) * 0.46, -Math.random() * 0.2);
        }
    }
    launch(pool, x, y, amount, vx, vy) {
        if (amount <= 0)
            return;
        if (this.droplets.length >= maxDroplets) {
            pool.add(amount, x);
            return;
        }
        pool.incoming += amount;
        this.droplets.push({ x, y, vx, vy, pool, volume: amount });
    }
    step(delta, opening, shakePhase) {
        if (shakePhase === undefined)
            this.shakeSpray = 0;
        else {
            this.shakeSpray -= delta;
            const tilt = Math.sin(shakePhase);
            for (const pool of [this.mainPool, this.trayPool]) {
                if (pool.volume < 5)
                    continue;
                pool.slosh(tilt * delta * 0.017);
                if (this.shakeSpray > 0 || Math.abs(tilt) < 0.55)
                    continue;
                const side = Math.sign(tilt);
                const x = side > 0 ? pool.right - 8 : pool.left + 8;
                const y = pool.surface(x);
                const volume = pool.take(x, Math.min(150, pool.volume * 0.045));
                for (let i = 0; i < 6; i++) {
                    this.launch(pool, x, y - 1, volume / 6, -side * (0.18 + Math.random() * 0.4), -(0.25 + Math.random() * 0.43));
                }
            }
            if (this.shakeSpray <= 0 && Math.abs(tilt) >= 0.55)
                this.shakeSpray = 125;
        }
        if (opening > 0 && this.chamber > 0) {
            const tray = this.trayPool;
            const available = Math.max(0, tray.capacity - tray.volume - tray.incoming);
            const amount = this.mainPool.take(config_1.hatchEnd, Math.min(available, delta * opening * 15));
            const x = config_1.hatchEnd - Math.random() * (config_1.hatchEnd - config_1.hatchX) * opening;
            this.launch(tray, x, config_1.arena.height, amount, (Math.random() - 0.5) * 0.1, 0.12);
        }
        if (this.chamber > 0)
            this.mainPool.settle(delta);
        if (this.tray > 0)
            this.trayPool.settle(delta);
        for (let i = this.outside.length - 1; i >= 0; i--) {
            const pool = this.outside[i];
            if (pool.volume < 1 && pool.incoming < 1e-6)
                this.outside.splice(i, 1);
            else if (pool.volume > 0)
                pool.spreadOnFloor(delta);
        }
        for (let i = this.droplets.length - 1; i >= 0; i--) {
            const particle = this.droplets[i];
            const { pool } = particle;
            particle.vy += gravity * delta;
            particle.x += particle.vx * delta;
            particle.y += particle.vy * delta;
            if (particle.x < pool.left || particle.x > pool.right) {
                particle.x = Math.max(pool.left, Math.min(pool.right, particle.x));
                particle.vx *= -0.55;
            }
            const surface = pool.surface(particle.x);
            if (particle.vy < 0 || (particle.y < surface && particle.y < pool.bottom))
                continue;
            pool.incoming -= particle.volume;
            // Large bucket streams displace the whole pool, not just one column.
            const local = Math.min(35, particle.volume);
            pool.add(local, particle.x);
            if (particle.volume > local) pool.add(particle.volume - local);
            this.droplets[i] = this.droplets[this.droplets.length - 1];
            this.droplets.pop();
        }
    }
    releaseContents(entity, limit = Infinity) {
        const volume = this.carried.get(entity) ?? 0;
        const amount = Math.min(volume, limit);
        if (amount <= 0)
            return;
        if (amount === volume)
            this.carried.delete(entity);
        else
            this.carried.set(entity, volume - amount);
        const { x, y } = entity.body.position;
        const target = this.poolAt(x, y, !!entity.retained) ??
            (x >= 0 && x <= config_1.arena.width && y < config_1.roofY ? this.mainPool : this.floorPool(x));
        const toTarget = target === this.trayPool
            ? Math.min(amount, Math.max(0, target.capacity - target.volume - target.incoming))
            : amount;
        const floor = this.outside.includes(target);
        const angle = Math.atan2(Math.sin(entity.body.angle), Math.cos(entity.body.angle));
        const direction = angle < 0 ? -1 : 1;
        const tilted = Math.abs(angle) < 1.18 && !entity.body.isStatic && limit !== Infinity
            ? angle + (direction * 1.18 - angle) * 0.18 : angle;
        if (tilted !== angle)
            matter_js_1.default.Body.setAngle(entity.body, tilted);
        // The SVG mouth sits above the center. Rotate its lower rim into world space.
        const lip = direction * 12;
        const mouth = -16;
        const rimX = x + lip * Math.cos(tilted) - mouth * Math.sin(tilted);
        const rimY = y + lip * Math.sin(tilted) + mouth * Math.cos(tilted);
        this.launch(target, rimX, rimY, toTarget, direction * 0.12, 0.17);
        if (amount > toTarget)
            this.launch(this.mainPool, x, config_1.arena.height - 12, amount - toTarget, 0, 0.1);
        if (floor && target.volume > 0) {
            // Split the landing stream sideways into the same outward-moving floor particles.
            const spray = target.take(x, Math.min(toTarget * 0.35, target.volume));
            this.launch(target, x, config_1.groundY - 2, spray / 2, -0.45, -0.12);
            this.launch(target, x, config_1.groundY - 2, spray / 2, 0.45, -0.12);
        }
    }
    scoop(entity, limit) {
        const { min, max } = entity.body.bounds;
        let collected = 0;
        for (let index = this.droplets.length - 1; index >= 0 && collected < limit; index--) {
            const particle = this.droplets[index];
            if (particle.x < min.x || particle.x > max.x || particle.y < min.y || particle.y > max.y)
                continue;
            const amount = Math.min(particle.volume, limit - collected);
            collected += amount;
            particle.pool.incoming -= amount;
            particle.volume -= amount;
            if (particle.volume === 0) {
                this.droplets[index] = this.droplets[this.droplets.length - 1];
                this.droplets.pop();
            }
        }
        return collected;
    }
    interact(entity, delta, held, sceneGravity, buoyant = floating.has(entity.kind), waveHeight) {
        const { body } = entity;
        const { x, y } = body.position;
        const bottom = body.bounds.max.y;
        const previous = this.contact.get(entity);
        const pool = this.poolAt(x, y, !!entity.retained);
        const surface = waveHeight ?? pool?.surface(x) ?? Infinity;
        const depth = bottom - surface;
        const wet = !!pool && depth > 0 && pool.bottom > surface;
        if (pool && pool.volume > 0 || previous)
            this.contact.set(entity, { bottom, wet });
        if (entity.kind === 'bucket') {
            if (!held)
                this.releaseContents(entity, delta * bucketCapacity / 1150);
            else {
                const filled = this.carried.get(entity) ?? 0;
                const allowance = Math.max(0, Math.min(bucketCapacity - filled, delta * bucketCapacity / 1350));
                const settled = pool && wet ? Math.min(pool.volume, allowance) : 0;
                if (settled > 0) {
                    const fraction = 1 - settled / pool.volume;
                    for (let i=0; i<pool.cells.length; i++) pool.cells[i] *= fraction;
                    pool.volume -= settled;
                }
                const amount = settled + this.scoop(entity, allowance - settled);
                if (amount > 0)
                    this.carried.set(entity, filled + amount);
            }
        }
        if (entity.kind === 'fire') {
            const previousScale = entity.waterScale ?? 1;
            const desired = wet ? 0.32 : 1;
            const scale = Math.abs(desired - previousScale) < 0.004 ? desired
                : desired + (previousScale - desired) * Math.exp(-delta / (wet ? 85 : 170));
            if (scale !== previousScale) {
                (0, resizeBody_1.resizeBody)(body, scale / previousScale, scale / previousScale);
                entity.waterScale = scale;
            }
        }
        if (!pool || !wet)
            return;
        const fallSpeed = body.isStatic ? (previous ? (bottom - previous.bottom) / delta : 0) : body.velocity.y / (1000 / 60);
        if (!previous?.wet && fallSpeed > 0.12) {
            const count = Math.min(15, Math.ceil(5 + fallSpeed * 13));
            const volume = pool.take(x, Math.min(pool.volume * 0.11, entity.radius * (2 + 4 * fallSpeed)));
            for (let i = 0; i < count; i++) {
                const spread = (i / (count - 1) - 0.5) * 2;
                const speed = Math.min(0.74, 0.26 + fallSpeed * 0.4);
                this.launch(pool, x, surface - 1, volume / count, spread * speed, -speed * (1.15 - 0.48 * Math.abs(spread)) * (0.65 + 0.35 * Math.random()));
            }
        }
        if (!body.isStatic) {
            const immersion = Math.min(1, depth / (bottom - body.bounds.min.y));
            const resistance = Math.exp(-delta * immersion * 0.018);
            const lift = buoyant ? delta * immersion * sceneGravity * 0.029 : 0;
            matter_js_1.default.Body.setVelocity(body, {
                x: body.velocity.x * resistance,
                y: body.velocity.y * resistance - lift,
            });
        }
    }
}
exports.Meltwater = Meltwater;

})(modules["reactions/Meltwater"]={});
(function(exports){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReactionEngine = void 0;
const matter_js_1 = __importDefault(modules["matter-js"]);
const config_1 = modules["core/config"];
const flower_1 = modules["emoji/flower"];
const catalog_1 = modules["emoji/catalog"];
const ReactionRules_1 = modules["reactions/ReactionRules"];
const Meltwater_1 = modules["reactions/Meltwater"];
const resizeBody_1 = modules["physics/resizeBody"];
const { Body } = matter_js_1.default;
class ReactionEngine {
    constructor() {
        this.water = new Meltwater_1.Meltwater();
    }
    contact(first, second, world, rule = ReactionRules_1.findRecipe(first.kind, second.kind)) {
        if (first.cooldown || second.cooldown || (rule?.effect==='sleep' && (first.sleepRemaining || second.sleepRemaining)))
            return;
        if (!rule || ((first.isSquare || second.isSquare) && rule.effect !== 'grow' && rule.effect !== 'roast'))
            return;
        const [actor, ingredient] = first.kind === rule.actor ? [first, second] : [second, first];
        if (rule.effect==='snowGrow' && (actor.reactionCounts?.snowGrow||0)>=3) return;
        if (rule.effect==='elongate' && actor.reactionCounts?.elongate) return;
        if (rule.effect === 'grow' && ReactionRules_1.isFullChick(actor))
            return;
        const offset = matter_js_1.default.Vector.sub(ingredient.body.position, actor.body.position);
        if (ingredient.reaction)
            return;
        // Keep the colour on this bite, including when it waits in the feeding queue.
        if (rule.effect==='grow' && ingredient.appleFed)
            rule={...rule,redWorm:true};
        if (actor.reaction) {
            if (rule.effect !== 'grow' || actor.reaction.rule.effect !== 'grow')
                return;
            const remaining = actor.isSquare ? ReactionRules_1.squareMealLimit - actor.extraMeals :
                Math.ceil((config_1.arena.height/2 - actor.reaction.startRadius)/(config_1.arena.radius*1.5)) + 1 + ReactionRules_1.squareMealLimit;
            const waiting = actor.incomingWorms ??= [];
            if (1 + waiting.length >= remaining)
                return;
            const previous = waiting[waiting.length-1];
            waiting.push({ rule, offset, foodRadius: ingredient.radius, elapsed: previous ? Math.min(0,previous.elapsed-60) : 0 });
            world.remove(ingredient);
            return;
        }
        if (rule.effect==='thaw' && actor.beforeFreeze) rule={...rule,result:actor.beforeFreeze};
        if(actor.kind==='snowman' && actor.snowFace && rule.ingredient==='fire'){
            rule={...rule,result:actor.snowFace,restoreSnow:true,name:'融雪还原表情'};
        }
        // Wake only after the recipe passes all checks, including growth limits.
        if (actor.sleepRemaining) actor.sleepRemaining = 0;
        actor.reaction = { rule, elapsed: 0, offset, foodRadius: ingredient.radius };
        if (rule.effect === 'grow') {
            actor.reaction.startRadius = actor.radius;
            actor.reaction.becomeSquare = actor.radius >= config_1.arena.height / 2;
        }
        const sources = new Set(actor.result?.ingredients);
        sources.add(ingredient.kind);
        actor.result = { name: rule.name, ingredients: [...sources] };
        if (rule.effect !== 'scare') world.remove(ingredient);
        if (actor.body.isStatic)
            return;
        if (rule.effect === 'scare')
            Body.setVelocity(actor.body, { x: -Math.sign(offset.x)*5, y: -8 });
        if (rule.effect === 'dash')
            Body.setVelocity(actor.body, { x: actor.body.position.x < config_1.arena.width / 2 ? 17 : -17, y: -5 });
        if (rule.effect === 'chase')
            Body.setVelocity(actor.body, { x: Math.sign(offset.x) * 8, y: -4 });
        if (rule.effect === 'sleep')
            Body.setVelocity(actor.body, { x: 0, y: 0 });
    }
    advance(actor, delta, cooldown, world, hatchOpen) {
        if (actor.incomingWorms?.length) {
            for (const worm of actor.incomingWorms) worm.elapsed += delta;
        }
        if (actor.sleepRemaining)
            actor.sleepRemaining = Math.max(0, actor.sleepRemaining - delta);
        actor.cooldown = Math.max(0, (actor.cooldown ?? 0) - delta);
        const reaction = actor.reaction;
        if (actor.kind === 'tulip' || actor.kind === '🌷') {
            const { x, y } = actor.body.position;
            const compact = !!actor.retained || (hatchOpen && x >= config_1.trayX && x <= config_1.trayEnd && y > config_1.arena.height / 2);
            const count = actor.reactionCounts?.elongate ?? 0;
            const start = (0, flower_1.flowerHeight)(count, compact);
            const progress = reaction?.rule.effect === 'elongate' ? Math.min(1, (reaction.elapsed + delta) / reaction.rule.duration) : 0;
            const height = start + ((0, flower_1.flowerHeight)(count + 1, compact) - start) * progress*progress*(3-2*progress);
            const previous = actor.heightScale ?? 1;
            if (height !== previous) {
                (0, resizeBody_1.resizeBody)(actor.body, height / previous, height / previous);
                actor.radius *= height / previous;
            }
            actor.heightScale = height;
            actor.compactFlower = compact;
        }
        if (!reaction)
            return;
        const waiting = actor.incomingWorms?.length || 0;
        const quickMeal = reaction.rule.effect === 'grow' && (waiting || reaction.followUp);
        reaction.elapsed += quickMeal ? delta * Math.min(6,3+waiting) : delta;
        const { rule } = reaction;
        const progress = Math.min(1, reaction.elapsed / rule.duration);
        const body = actor.body;
        if(rule.effect==='snowGrow' || (actor.kind==='snowman' && (rule.result==='water'||rule.restoreSnow))){
            reaction.startRadius ??= actor.radius;
            const u=Math.min(1,Math.max(0,(progress-.18)/.82));
            const restoredRadius=rule.restoreSnow ? actor.snowFaceRadius : undefined;
            const target=rule.effect==='snowGrow' ? reaction.startRadius+9 : (restoredRadius??config_1.arena.radius);
            const radius=reaction.startRadius+(target-reaction.startRadius)*u*u*(3-2*u);
            (0, resizeBody_1.resizeBody)(body,radius/actor.radius,radius/actor.radius);
            actor.radius=radius;
            const {width,height}=config_1.arena;
            Body.setPosition(body,{x:Math.max(radius,Math.min(width-radius,body.position.x)),
                y:Math.max(radius,Math.min(height-radius,body.position.y))});
        }
        if (rule.effect === 'grow' && !reaction.becomeSquare && progress > 0.58) {
            const { width, height } = config_1.arena;
            const from = reaction.startRadius;
            const to = Math.min(height / 2, from + config_1.arena.radius * 1.5);
            const t = (progress - 0.58) / 0.42;
            const radius = from + (to - from) * t * t * (3 - 2 * t);
            (0, resizeBody_1.resizeBody)(body, radius / actor.radius, radius / actor.radius);
            actor.radius = radius;
            Body.setPosition(body, {
                x: Math.max(radius, Math.min(width - radius, body.position.x)),
                y: Math.max(radius, Math.min(height - radius, body.position.y)),
            });
        }
        if (!body.isStatic) {
            if (rule.effect === 'dash') {
                if (body.speed < 1)
                    Body.setVelocity(body, { x: body.position.x < config_1.arena.width / 2 ? 16 : -16, y: -5 });
                Body.setSpeed(body, 17);
            }
            if (rule.effect === 'thrust')
                Body.setVelocity(body, { x: 0, y: -15 });
        }
        if (progress < 1)
            return;
        actor.reaction = undefined;
        if (rule.redWorm) actor.redWorms=(actor.redWorms||0)+1;
        if (rule.effect === 'roast' || rule.effect === 'pumpkinBurst') {
            reaction.chiliDrop=world.burstFood(actor,rule.result);
            return;
        }
        if (reaction.becomeSquare)
            world.squareChick(actor);
        if (rule.effect === 'grow' && waiting) {
            const worm = actor.incomingWorms.shift();
            actor.reaction = { rule: worm.rule, elapsed: worm.rule.duration * ReactionRules_1.approachProgress(worm), offset: worm.offset, foodRadius: worm.foodRadius, startRadius: actor.radius,
                becomeSquare: actor.radius >= config_1.arena.height/2, followUp: true };
            return;
        }
        if (rule.effect === 'sleep')
            actor.sleepRemaining = 60_000;
        if (rule.effect === 'unwrap' || rule.effect === 'melt') {
            const { x, y } = body.position;
            if (rule.effect === 'melt')
                this.water.add(x, y, !!actor.retained);
            world.remove(actor);
            if (rule.effect === 'unwrap')
                world.spawn(x, y, (0, catalog_1.randomKind)());
            return;
        }
        if(rule.effect==='snowCover'){
            actor.snowFace=actor.kind;
            actor.snowFaceRadius=actor.radius;
        }
        if(actor.kind==='snowman' && rule.result!=='snowman'){
            delete actor.snowFace;
            delete actor.snowFaceRadius;
            if(actor.reactionCounts)delete actor.reactionCounts.snowGrow;
            if(!rule.restoreSnow)delete actor.beforeFreeze;
        }
        if (rule.effect==='freeze') actor.beforeFreeze=actor.kind;
        else if (rule.effect!=='snowCover' && (actor.kind==='frozen'||actor.kind==='🥶')) delete actor.beforeFreeze;
        if ('result' in rule)
            actor.kind = rule.result;
        const counts = actor.reactionCounts ?? (actor.reactionCounts = {});
        counts[rule.effect] = (counts[rule.effect] ?? 0) + 1;
        if ((rule.effect === 'dash' || rule.effect === 'thrust') && !body.isStatic) {
            Body.setVelocity(body, { x: body.velocity.x * 0.18, y: body.velocity.y * 0.18 });
        }
        actor.cooldown = rule.effect === 'grow' ? 0 : cooldown;
    }
}
exports.ReactionEngine = ReactionEngine;

})(modules["reactions/ReactionEngine"]={});

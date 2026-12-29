/* Exercise the shipped desktop page with only the native HTTP boundary mocked. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../Prism.html'),'utf8').split('<script>')[1].split('</script>')[0];
const elements=new Map(),pending=[],overlays=[];
function el(id){
  if(!elements.has(id))elements.set(id,{id,open:false,innerHTML:'',value:'',dataset:{},
    classList:{add(){},remove(){},toggle(){}},close(){this.open=false},showModal(){this.open=true},
    addEventListener(){},focus(){},scrollTop:0});
  return elements.get(id);
}
function fetch(uri,opts){
  if(uri==='hero'){
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.redirect,'error');
    return new Promise(resolve=>pending.push(data=>resolve({ok:true,json:async()=>data})));
  }
  if(uri==='wait')return new Promise(()=>{});
  if(uri==='key/status')return Promise.resolve({text:async()=>'F8'});
  if(uri.startsWith('show/'))overlays.push(decodeURIComponent(uri));
  else assert.equal(uri,'dismiss');
  return Promise.resolve({});
}
let bitmap;
const context={console,AbortController,fetch,location:{hostname:'127.0.0.1',pathname:'/'+'a'.repeat(32)+'/'},
  document:{getElementById:el,querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({})},
  createImageBitmap:()=>new Promise(resolve=>{bitmap=resolve}),window:{scrollTo(){}},setTimeout(){},clearTimeout(){},addEventListener(){}};
const app=vm.runInNewContext(code+'\n;({act,scanned,state,result,heroStatus,needsHero,loadImage})',context);
const {act,state,heroStatus}=app;
const scan=(seq,uncertain=false)=>app.scanned([1048,1344,1027].map((id,i)=>({id,uncertain:uncertain&&i===0,hits:[]})),seq);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function reply(championName){
  assert(pending.length);
  pending.shift()({championName});await tick();
}
(async()=>{
  await tick();assert.equal(pending.length,0);
  act('add');act('select:1019');scan(1);
  assert(app.needsHero());assert.equal(app.result().top,undefined);
  assert.equal(overlays.length,0);
  await reply('阿卡丽');
  assert.equal(state.h,84);assert.equal(app.result().top.a,1027);
  assert(overlays.at(-1).includes('S级'));assert(overlays.at(-1).startsWith('show/1/3/阿卡丽/'));
  scan(2);scan(3);
  assert(!el('main').innerHTML.includes('class="rank rank-'));
  await reply('Jinx');assert(heroStatus.busy);assert.equal(overlays.length,1);
  await reply('Akali');assert.equal(heroStatus.kind,'auto');assert.equal(overlays.length,2);
  scan(4);act('choose:222');await reply('Akali');
  assert.equal(state.h,222);assert.equal(heroStatus.kind,'manual');
  scan(5);assert.equal(pending.length,0);assert(overlays.at(-1).includes('金克丝'));
  act('new');scan(6);await reply('');
  assert(app.needsHero());assert.equal(app.result().top,undefined);
  assert(overlays.at(-1).startsWith('show/6/0/按 H 选英雄'));
  assert(!overlays.at(-1).includes('%'));
  act('choose:84');assert.equal(app.result().top.a,1344);
  act('new');scan(7);act('new');await reply('Jinx');
  assert.equal(heroStatus.kind,'idle');assert(state.slots.every(x=>!x));
  scan(8);await reply('Akali');act('take:0');scan(9);await reply('Jinx');
  assert.equal(heroStatus.kind,'changed');assert.equal(state.owned[0],1048);assert(app.needsHero());
  scan(10);await reply('');assert.equal(heroStatus.suggested,0);
  assert.equal(state.slots[0],null);act('choose:222');assert.equal(state.slots[0],1048);
  assert.equal(state.owned.length,0);
  act('new');scan(11);act('demo');await reply('Jinx');assert.equal(state.source,'示例');
  act('new');scan(12);scan(0);await reply('Annie');assert.equal(state.source,'截图识别');assert(app.needsHero());
  const late=app.loadImage({type:'image/png',size:1024});let closed=false;act('new');
  bitmap({close(){closed=true}});await late;assert(closed);assert(state.slots.every(x=>!x));
  act('autohero');act('close');scan(13);assert.equal(pending.length,0);assert(app.needsHero());
  act('detecthero');await reply('Akali');assert.equal(state.h,84);assert(!app.needsHero());
  scan(14,true);assert(!overlays.at(-1).includes('B级  44.16%'));assert(overlays.at(-1).startsWith('show/14/0/'));
  act('new');act('demo');act('add');act('select:1019');act('choose:222');
  assert.equal(state.owned[0],1019);
  console.log('Hero lookup, delayed replies, hotkey races, manual locks, conflicts, screenshots and grade visibility passed.');
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1});

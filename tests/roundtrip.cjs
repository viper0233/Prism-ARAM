const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),path=require('node:path'),sp=require('node:child_process'),assert=require('node:assert/strict');
const test=path.resolve(process.argv[2]),src=path.join(__dirname,'../src');
const code=['data','engine','features','vision','icons','bridge','sync','update','ui'].map(f=>fs.readFileSync(path.join(src,f+'.js'),'utf8')).join('\n');
const can=createCanvas(1920,1080),ctx=can.getContext('2d');
ctx.fillStyle='#071d24';ctx.fillRect(0,0,1920,1080);ctx.font='700 21px "Noto Sans CJK SC"';ctx.textAlign='center';ctx.fillStyle='#fdece3';
['珠光护手','最终形态','大地苏醒'].forEach((s,i)=>ctx.fillText(s,960+354*(i-1),437));
const pixels=Buffer.from(ctx.getImageData(0,0,1920,1080).data);
for(let i=0;i<pixels.length;i+=4){let b=pixels[i];pixels[i]=pixels[i+2];pixels[i+2]=b}
let bytes=sp.execFileSync(test,[],{input:pixels,maxBuffer:2000000});let calls=0;
const fixed=new Map(),el=id=>{if(!fixed.has(id))fixed.set(id,{dataset:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},open:false,close(){this.open=false},showModal(){this.open=true},focus(){}});return fixed.get(id)};
let api={setTimeout(){},clearTimeout(){},location:{hostname:'127.0.0.1',pathname:'/0123456789abcdef0123456789abcdef/'},
 document:{getElementById:el,querySelector:el,querySelectorAll:()=>[],addEventListener(){},createElement:()=>createCanvas(420,48)},
 addEventListener(){},window:{scrollTo(){}},fetch,assert};
function fetch(uri){
 if(uri==='key/status')return Promise.resolve({text:()=>Promise.resolve('F8')});
 if(uri==='wait'){
   if(calls)return new Promise(()=>{});
   return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))});
 }
 if(uri.startsWith('show/')){
  calls++;
  sp.execFileSync(test,['parse'],{input:Buffer.from(uri)});
  console.log('Decoded:',decodeURIComponent(uri));return Promise.resolve({});
 }
 return Promise.reject(Error('Unexpected request: '+uri));
}
new Function(...Object.keys(api),code+'\nstate.owned=[1019]')(...Object.values(api));
setImmediate(()=>{assert.equal(calls,1);assert(el('main').innerHTML.includes('全凭身法'));console.log('Simulated capture → JS recognition → ranking → native overlay payload passed.')});

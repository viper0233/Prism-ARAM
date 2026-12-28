/* Optional regression test. Requires @napi-rs/canvas and Noto Sans/Serif CJK SC. No game assets. */
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['data','engine','features','vision'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
new Function('document','createCanvas','assert',code+'\n('+checkVision.toString()+')()')({createElement:()=>createCanvas(420,48)},createCanvas,assert);
function checkVision(){
 let total=0,ok=0,miss=0,wrong=0,caution=0;
 for(let [w,h,weight,font,off] of [[1920,1080,700,'Sans',0],[2560,1440,500,'Sans',.035],[1920,1080,700,'Serif',0],[1366,768,500,'Sans',0],[2560,1600,700,'Sans',-.02]]){
  let c=createCanvas(w,h),ctx=c.getContext('2d');ctx.textAlign='center';ctx.textBaseline='middle';
  let failures=[];
  for(let q=0;q<augIDs.length;q+=3){
   ctx.fillStyle='#0d2631';ctx.fillRect(0,0,w,h);
   let cards=augIDs.slice(q,q+3);
   for(let [j,a] of cards.entries()){
    let x=w/2+(j-1)*.328*h,y=(.4+off)*h;
    ctx.strokeStyle='#eceef3';ctx.lineWidth=h*.013;ctx.strokeRect(x-.14*h,.17*h,.28*h,.46*h);
    ctx.fillStyle='#f5eddf';ctx.font=weight+' '+Math.round(.0195*h)+'px "Noto '+font+' CJK SC"';ctx.fillText(A[a][0],x,y);
    ctx.font='400 '+Math.round(.012*h)+'px "Noto Sans CJK SC"';ctx.fillText("强化效果描述，测试其余文字干扰",x,y+h*.064);
   }
   let top=Math.floor(h*.20),avail=Math.floor(h*.42),width=Math.floor(h*1.19);
   let data=Vision.grey(ctx.getImageData(Math.floor((w-width)/2),top,width,avail).data);
   let res=Vision.detect(data,width,avail,h,top/h);
   for(let [j,a] of cards.entries()){
    total++;
    if(res[j].id===a)ok++;
    else {failures.push([A[a][0],A[res[j].id]?.[0]]);if(res[j].id)wrong++;else miss++}
    if(res[j].uncertain)caution++;
   }
  }
  console.log(w,h,font,failures.length,failures.slice(0,5));
 }
 assert(Vision.detect(new Uint8Array(1200*400),1200,400,1000,.2).every(r=>r.id===null));
 console.log({total,ok,miss,wrong,caution});assert.equal(wrong,0);assert(ok/total>=.97);
}

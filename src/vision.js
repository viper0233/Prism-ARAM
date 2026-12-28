/* Offline, closed-vocabulary recognition. Pixel buffers never leave this computer.
   x, y offsets and card spacing are measured in units of the client height. */
const Vision=(()=>{
let library=null;
function descriptor(data,stride,x,y,w,h,m,threshold){
  const N=m*10,M=13,L=N*M,v=new Float32Array(L);
  // Area resampling preserves thin strokes and works for small in-game text.
  let sum=0,ss=0;
  for(let j=0;j<M;j++){
    let y0=j*h/M,y1=(j+1)*h/M;
    for(let i=0;i<N;i++){
      let x0=i*w/N,x1=(i+1)*w/N,d=0;
      for(let r=y0|0;r<y1;r++){
        let a=Math.min(r+1,y1)-Math.max(r,y0),off=(r+y)*stride+x;
        for(let c=x0|0;c<x1;c++){
          let raw=data[off+c];
          d+=Math.min(1,Math.max(0,(raw-threshold*.55)/105))*a*(Math.min(c+1,x1)-Math.max(c,x0));
        }
      }
      const t=d*N*M/(w*h);
      v[j*N+i]=t;sum+=t;ss+=t*t;
    }
  }
  let mean=sum/L,scale=1/Math.sqrt(Math.max(.0001,ss-L*mean*mean));
  for(let k=0;k<L;k++)v[k]=(v[k]-mean)*scale;
  return v;
}
function grey(pix){
  let out=new Uint8Array(pix.length/4);
  for(let i=0,j=0;i<pix.length;i+=4,j++)out[j]=(Math.min(pix[i],pix[i+1],pix[i+2])*2+pix[i]+pix[i+1])>>2;
  return out;
}
function bbox(data,stride,x0,y0,x1,y1,th){
  let left=x1,top=y1,right=x0-1,bottom=y0-1;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(data[y*stride+x]>=th){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(right<left)return null;
  return [left,top,right-left+1,bottom-top+1];
}
function warm(){
  if(library)return;
  library=[];
  if(typeof fixedFeatures!=='undefined'){
    for(let [id,m,r,bytes] of fixedFeatures){
      if(!known(id))continue;
      const raw=atob(bytes),v=new Float32Array(raw.length);let ss=0;
      for(let i=0;i<v.length;i++){v[i]=(raw.charCodeAt(i)-128)/512;ss+=v[i]*v[i]}
      const scale=1/Math.sqrt(Math.max(.001,ss));
      for(let i=0;i<v.length;i++)v[i]*=scale;
      library.push({id,m,r,v});
    }
  }
  const c=document.createElement('canvas');c.width=420;c.height=48;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  const forms=[];
  for(let id of augIDs){
    let name=A[id][0],words=[name,...(name.includes('：')?[name.replace('：',':'),name.split('：')[1]]:[])];
    if(known(id)){
      if(name.includes('！')&&id!==3004)words.push(name.replace(/！/g,''));
      if(id===3004)words.push('罪恶快感!');
      if([1152,1154,1156,1337,1361,2055,2100,2102,2103,2116,2141,3048].includes(id)){
        words.push('任务：'+name,'任务： '+name,'任务: '+name);
      }
      if([3170,3171,3172,3173,1150,1151,1103].includes(id)){
        const skill=({3170:'Q',3171:'W',3172:'E',3173:'R',1150:'W',1151:'E',1103:'Q'})[id];
        words.push(name+' '+skill,name+'（'+skill+'）',name+skill);
      }
      if(id===3078)words.push('鼓声暴起低音轰鸣');
      if(id===2018)words.push('纯粹主义者-术师','纯粹主义者');
      if(id===12317)words.push('潘多拉的盒子');
      if(id===1156)words.push('任务：沃格勒特的巫师帽','任务：沃格勒特的巫师帽！');
    }
    for(let word of new Set(words))if(word)forms.push([word,id]);
  }
  for(let [family,weight,size] of [['"Microsoft YaHei","Noto Sans CJK SC",sans-serif',700,25],['"Microsoft YaHei UI","Noto Sans CJK SC",sans-serif',400,20],['"SimHei","Noto Sans CJK SC",sans-serif',700,17],['"SimSun","Noto Serif CJK SC",serif',700,25]]){
    ctx.font=weight+' '+size+'px '+family;
    for(let [word,id] of forms){
      const right=Math.min(c.width,Math.ceil(ctx.measureText(word).width)+8),m=word.length;
      ctx.fillStyle='#000';ctx.fillRect(0,0,right,48);
      ctx.fillStyle='#fff';ctx.fillText(word,3,36);
      const data=grey(ctx.getImageData(0,0,right,48).data),box=bbox(data,right,0,0,right,48,120);
      if(!box)continue;
      library.push({id,m,r:box[2]/box[3],v:descriptor(data,right,...box,m,120)});
    }
  }
}
function match(data,w,box,th){
  let vectors={},scores={},r=box[2]/box[3];
  for(let t of library){
    let diff=Math.abs(Math.log(t.r/r));
    if(diff>.26)continue;
    const d=vectors[t.m]??=descriptor(data,w,...box,t.m,th);
    let v=t.v,sim=0;
    for(let j=0;j<d.length;j++)sim+=d[j]*v[j];
    sim-=diff*.53;
    if((scores[t.id]??-2)<sim)scores[t.id]=sim;
  }
  return Object.entries(scores).map(([a,x])=>[+a,x]).sort((a,b)=>b[1]-a[1]).slice(0,5);
}
function detect(data,w,h,unit=h,top=0,opt={}){
  warm();
  const yCenter=opt.y??.4, stride=opt.gap??.328, offset=opt.x??0;
  const results=[];
  for(let slot=-1;slot<2;slot++){
    let cx=w/2+(slot*stride+offset)*unit,cy=(yCenter-top)*unit;
    let hh=unit*(opt.narrow?.04:.116);
    
    let y0=Math.max(0,Math.round(cy-hh)),y1=Math.min(h,Math.round(cy+hh));
    let topHits={},seen=new Set();
    for(let factor of [.121,.093,.071]){
    let hw=unit*Math.min(factor,stride*.37);
    let x0=Math.max(0,Math.round(cx-hw)),x1=Math.min(w,Math.round(cx+hw));
    for(let th of [145,105,184]){
      let start=-1;
      for(let r=y0;r<=y1;r++){
        let cnt=0;
        if(r!==y1)for(let k=r*w+x0;k<r*w+x1;k++)if(data[k]>=th)cnt++;
        if(cnt>=2&&start<0)start=r;
        if(cnt>=2||start<0)continue;
        let end=r,sy=start;start=-1;
        if(end-sy<Math.max(8,unit*.0124)||end-sy>unit*.038)continue;
        let box=bbox(data,w,x0,sy,x1,end,th);if(!box)continue;
        let [x,y,bw,bh]=box;
        let dx=Math.abs(x+(bw-1)/2-cx)/unit,dy=Math.abs(y+bh/2-cy)/unit;
        if((x===x0||x+bw===x1)&&bw>4*bh)continue;
        if(dx>.037||bw/bh<.58||bw/bh>14||seen.has(box+'|'+th))continue;
        seen.add(box+'|'+th);
        let matches=match(data,w,box,th);
        for(let [a,sim] of matches){
          const score=sim-Math.min(.09,dx*2)-Math.min(.11,dy*.98)-Math.min(.1,Math.abs(.018-bh/unit)*5);
          if(score>(topHits[a]?.score??-2))topHits[a]={a,score,sim,box};
        }
      }
    }
    if(Object.values(topHits).some(z=>z.score>.64))break;
    }
    let hits=Object.values(topHits).sort((a,b)=>b.score-a.score).slice(0,4);
    let first=hits[0],gap=(first?.score||0)-(hits[1]?.score||0);
    const sure=first&&((first.score>.425&&gap>.075)||(first.score>.56&&gap>.033)||(first.score>.335&&gap>.16));
    results.push({id:sure?first.a:null,hits,uncertain:!sure||first.score<.49||gap<.09});
  }
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
    if(results[i].id&&results[i].id===results[j].id){
      const z=results[i].hits[0].score<results[j].hits[0].score?results[i]:results[j];
      z.uncertain=true;z.id=null;
    }
  }
  return results;
}
return {warm,detect,grey,reset(){library=null}};
})();

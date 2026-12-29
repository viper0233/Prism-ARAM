/* Offline, closed-vocabulary recognition. Pixel buffers never leave this computer.
   x, y offsets and card spacing are measured in units of the client height. */
const Vision=(()=>{
let library=null,baseIndex=null,smallIndex=null,renderSamples=null,letterForms=null;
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
// Restrict comparisons to templates with a plausible width/height ratio.
function indexTemplates(templates){
  const groups=new Map();
  for(const t of templates){
    t.logRatio=Math.log(t.r);
    const from=Math.floor((t.logRatio-.26)*10),to=Math.floor((t.logRatio+.26)*10);
    for(let i=from;i<=to;i++){
      if(!groups.has(i))groups.set(i,[]);
      groups.get(i).push(t);
    }
  }
  return groups;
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
  const glyphCache=new Map();
  letterForms=(word,size)=>{
    const key=word+size;
    if(glyphCache.has(key))return glyphCache.get(key);
    const shapes=[],right=42;
    for(const font of ['700 @px "Microsoft YaHei"','500 @px "Noto Sans CJK SC","Noto Sans SC"','700 @px "Noto Sans CJK SC","Noto Sans SC"','700 @px "SimSun"']){
      ctx.font=font.replace('@',size);
      ctx.fillStyle='#000';ctx.fillRect(0,0,right,48);
      ctx.fillStyle='#fff';ctx.fillText(word,3,36);
      const g=grey(ctx.getImageData(0,0,right,48).data),b=bbox(g,right,0,0,right,48,120);
      if(b)shapes.push(descriptor(g,right,...b,1,120));
    }
    if(glyphCache.size>=320)glyphCache.delete(glyphCache.keys().next().value);
    glyphCache.set(key,shapes);return shapes;
  };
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
  renderSamples=(bank,family,weight,size)=>{
    ctx.font=weight+' '+size+'px '+family;
    for(let [word,id] of forms){
      const right=Math.min(c.width,Math.ceil(ctx.measureText(word).width)+8),m=word.length;
      ctx.fillStyle='#000';ctx.fillRect(0,0,right,48);
      ctx.fillStyle='#fff';ctx.fillText(word,3,36);
      const data=grey(ctx.getImageData(0,0,right,48).data),box=bbox(data,right,0,0,right,48,120);
      if(!box)continue;
      bank.push({id,m,r:box[2]/box[3],v:descriptor(data,right,...box,m,120)});
    }
  };
  for(let style of [['"Microsoft YaHei","Noto Sans CJK SC",sans-serif',700,25],['"Microsoft YaHei UI","Noto Sans CJK SC",sans-serif',400,20],['"SimHei","Noto Sans CJK SC",sans-serif',700,17],['"SimSun","Noto Serif CJK SC",serif',700,25]]){
    renderSamples(library,...style);
  }
  baseIndex=indexTemplates(library);
}
function templates(unit){
  if(unit>900)return baseIndex;
  if(!smallIndex){
    // Pixel hinting changes the shape of strokes at 720p/768p. Generate local
    // small fonts only for clients which need them, never on every frame.
    const bank=library.slice();
    renderSamples(bank,'"Microsoft YaHei","Noto Sans CJK SC",sans-serif',700,15);
    renderSamples(bank,'"Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",sans-serif',500,15);
    smallIndex=indexTemplates(bank);
  }
  return smallIndex;
}
function match(data,w,box,th,index){
  let vectors={},scores={},r=Math.log(box[2]/box[3]);
  for(let t of index.get(Math.floor(r*10))||[]){
    let diff=Math.abs(t.logRatio-r);
    if(diff>.26)continue;
    const d=vectors[t.m]??=descriptor(data,w,...box,t.m,th);
    let v=t.v,sim=0;
    for(let j=0;j<d.length;j++)sim+=d[j]*v[j];
    sim-=diff*.53;
    if((scores[t.id]??-2)<sim)scores[t.id]=sim;
  }
  return Object.entries(scores).map(([a,x])=>[+a,x]).sort((a,b)=>b[1]-a[1]).slice(0,5);
}
function letterScore(data,w,box,word,j,th){
  const [x,y,bw,bh]=box,step=bw/word.length;
  const b=bbox(data,w,x+Math.round(step*j),y,x+Math.round(step*(j+1)),y+bh,th);
  if(!b)return 0;
  const d=descriptor(data,w,...b,1,th);
  let best=0;
  const size=Math.max(11,Math.min(31,Math.round(step)));
  for(const px of [size,size+1]){
    for(const v of letterForms(word[j],px)){
      let sim=0;
      for(let i=0;i<d.length;i++)sim+=d[i]*v[i];
      best=Math.max(best,sim);
    }
  }
  return best;
}
function detect(data,w,h,unit=h,top=0,opt={}){
  warm();
  const yCenter=opt.y??.4, stride=opt.gap??.328, offset=opt.x??0;
  const index=templates(unit),cy=(yCenter-top)*unit,cx=i=>w/2+((i-1)*stride+offset)*unit;
  function scan(cx,cy,hh){
    let y0=Math.max(0,Math.round(cy-hh)),y1=Math.min(h,Math.round(cy+hh));
    let topHits={},seen=new Set();
    for(let factor of [.121,.093,.071]){
    let hw=unit*Math.min(factor,stride*.37);
    let x0=Math.max(0,Math.round(cx-hw)),x1=Math.min(w,Math.round(cx+hw));
    for(let th of [145,105,184]){
      let start=-1;
      for(let r=y0;r<=y1;r++){
        let cnt=0;
        if(r!==y1)for(let k=r*w+x0;k<r*w+x1;k++)if(data[k]>=th&&++cnt===2)break;
        if(cnt>=2&&start<0)start=r;
        if(cnt>=2||start<0)continue;
        let end=r,sy=start;start=-1;
        if(end-sy<Math.max(8,unit*.0124)||end-sy>unit*.038)continue;
        let box=bbox(data,w,x0,sy,x1,end,th);if(!box)continue;
        let [x,y,bw,bh]=box;
        let dx=Math.abs(x+(bw-1)/2-cx)/unit,dy=Math.abs(y+bh/2-cy)/unit;
        // A clipped prefix can itself leave a valid, shorter title.
        if(x-x0<unit*.004||x1-x-bw<unit*.004)continue;
        if(dx>.037||bw/bh<.58||bw/bh>14||seen.has(box+'|'+th))continue;
        seen.add(box+'|'+th);
        let matches=match(data,w,box,th,index);
        for(let [a,sim] of matches){
          const score=sim-Math.min(.09,dx*2)-Math.min(.11,dy*.98)-Math.min(.1,Math.abs(.018-bh/unit)*5);
          if(score>(topHits[a]?.score??-2))topHits[a]={a,score,sim,box,th};
        }
      }
    }
    if(Object.values(topHits).some(z=>z.score>.64))break;
    }
    let hits=Object.values(topHits).sort((a,b)=>b.score-a.score).slice(0,4);
    let first=hits[0],gap=(first?.score||0)-(hits[1]?.score||0);
    if(!first)return {id:null,hits,uncertain:true};
    const word=A[first.a][0],other=hits[1]&&A[hits[1].a][0];
    if(word.length>=5&&word.length===other?.length&&gap<.17&&/^[\u3400-\u9fff]+$/.test(word)){
      // Near-identical names can score highly on their common suffix alone.
      // Compare only the differing character and always request confirmation.
      const diffs=[...word].map((c,j)=>c===other[j]?-1:j).filter(j=>j>=0);
      if(diffs.length===1){
        const diff=letterScore(data,w,first.box,word,diffs[0],first.th)-letterScore(data,w,first.box,other,diffs[0],first.th);
        if(diff<-.08)[hits[0],hits[1]]=[hits[1],hits[0]];
        return {id:first.score>.55&&(Math.abs(diff)>.08||(gap>.033&&diff>=0))?hits[0].a:null,hits,uncertain:true};
      }
    }
    let sure=(first.score>.425&&gap>.075)||(first.score>.56&&gap>.033)||(first.score>.335&&gap>.16);
    if(!sure&&unit<=900&&first.score>.43&&gap>.05&&/^[\u3400-\u9fff]{2,4}$/.test(word)){
      sure=[...word].every((_,j)=>letterScore(data,w,first.box,word,j,first.th)>.59);
    }
    return {id:sure?first.a:null,hits,uncertain:!sure||first.score<.49||gap<.09};
  }
  const results=[0,1,2].map(i=>scan(cx(i),cy,unit*(opt.narrow?.04:.116)));
  const center=results[1];
  if(center.id&&!opt.narrow){
    // A wider/narrower layout leaves the middle card in place. Only retry the
    // missing side titles on this confirmed text row, close to the user's gap.
    const [,y,,height]=center.hits[0].box,row=y+height/2;
    const shifts=[0,0,0];
    for(const i of [0,2]){
      const r=results[i];
      if(r.id&&!r.uncertain)continue;
      let best;
      for(const change of [-.055,.055]){
        const candidate=scan(cx(i)+(i-1)*unit*change,row,.028*unit);
        if(!candidate.id||candidate.id===center.id)continue;
        const first=candidate.hits[0],[x,ty,tw,th]=first.box;
        if(first.score<.47||first.score<=(r.hits[0]?.score||0)||Math.abs(ty+th/2-row)>.01*unit||Math.abs(height-th)>.007*unit)continue;
        if(!best||first.score>best.hits[0].score){
          best=candidate;shifts[i]=(x+tw/2-cx(i))*(i-1)/unit;
        }
      }
      if(best)results[i]=best;
    }
    // Asymmetric offsets can be decoration or a different row of text.
    if(Math.abs(shifts[0]-shifts[2])>.02){
      for(const i of [0,2])if(shifts[i])results[i].uncertain=true;
    }
  }
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
    if(results[i].id&&results[i].id===results[j].id){
      const z=results[i].hits[0].score<results[j].hits[0].score?results[i]:results[j];
      z.uncertain=true;z.id=null;
    }
  }
  // A complete, level row supports lower-contrast fonts. Partial weak guesses
  // on unrelated screens must not participate in ranking.
  const matched=results.filter(r=>r.id);
  const rowY=matched.map(r=>r.hits[0].box[1]);
  if(!matched.some(r=>r.hits[0].score>=.66)&&
      (matched.length<3||Math.max(...rowY)-Math.min(...rowY)>.012*unit)){
    for(const r of matched){
      r.uncertain=true;
      if(matched.length===1)r.id=null;
    }
  }
  return results;
}
return {warm,detect,grey,reset(){library=baseIndex=smallIndex=renderSamples=letterForms=null}};
})();

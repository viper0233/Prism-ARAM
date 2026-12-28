// Optional maintainer tool. Precompute normalized title features for computers
// without Noto Sans CJK SC. The application also samples local Windows fonts.
const fs=require('node:fs'),path=require('node:path'),{createCanvas}=require('@napi-rs/canvas');
const code=['data','engine','vision'].map(f=>fs.readFileSync(path.join(__dirname,f+'.js'),'utf8')).join('\n');
const withExport=code.replace('return {warm,detect,grey,','return {warm,detect,grey,features:()=>library,');
const script=new Function('document',withExport+'\nVision.warm();return Vision.features()');
const bank=script({createElement:()=>createCanvas(400,50)});
const rows=[];
for(let i=0;i<bank.length;i++){
 if(i>=bank.length/4&&i<bank.length/2||i>=bank.length*3/4)continue;
 let {id,m,r,v}=bank[i];
 const bytes=Buffer.from(Array.from(v,q=>Math.max(0,Math.min(255,Math.round(128+q*512)))));
 rows.push([id,m,+r.toFixed(4),bytes.toString('base64')]);
}
fs.writeFileSync(path.join(__dirname,'features.js'),'const fixedFeatures='+JSON.stringify(rows)+';\n');console.log('Font reference features',rows.length);

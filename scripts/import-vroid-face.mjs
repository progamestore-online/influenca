// Extract only the CC0 VRoid female base head, with its authored expression
// targets and face textures. No body, clothing, hair or original VRM is shipped.
import fs from 'node:fs';import crypto from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';import sharp from 'sharp';
const input=fs.readFileSync(process.argv[2]),sha=crypto.createHash('sha256').update(input).digest('hex');
if(sha!=='1995f174f6c8f2211f3c56c9e5fe4f9daf27ee5e648f129479582a259238149b')throw Error('Unverified model bytes');
const n=input.readUInt32LE(12),doc=JSON.parse(input.subarray(20,20+n)),bin=input.subarray(28+n);
if(doc.extensions.VRM.meta.licenseName!=='CC0'||doc.meshes[0].name!=='Face.baked')throw Error('Unexpected source');
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'../src/character-data');
const access=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],step={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],o=(v.byteOffset||0)+(a.byteOffset||0),size={5126:4,5125:4,5123:2,5121:1}[a.componentType],reader={5126:'readFloatLE',5125:'readUInt32LE',5123:'readUInt16LE',5121:'readUInt8'}[a.componentType];return Array.from({length:a.count},(_,i)=>Array.from({length:step},(_,k)=>bin[reader](o+i*(v.byteStride||size*step)+k*size)));};
const prim=doc.meshes[0].primitives[0],orig=access(prim.attributes.POSITION),uv=access(prim.attributes.TEXCOORD_0);
const mapY=y=>{const anchors=[[1.354389,-.365],[1.39,-.235],[1.424,-.082],[1.447,.025],[1.472,.120],[1.586522,.397]];for(let i=1;i<anchors.length;i++)if(y<=anchors[i][0]){const[a,b]=anchors[i-1],[c,d]=anchors[i];return b+(d-b)*(y-a)/(c-a);}return .397;};
const transform=([x,y,z])=>[-x*3.35,mapY(y),-.35-z*4.20];
const pack=(a,signed=true)=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>signed?b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(v))),i*2):b.writeUInt16LE(Math.round(v),i*2));return b.toString('base64');};
const pos=orig.map(transform);
const targets={};for(const i of [0,2,3,6,7,8,9,10,11,12,13,16,17,20,21,22,26,27,29,30,31,33,37,38,39,40,41]){
 const deltas=access(prim.targets[i].POSITION);const sparse=[];deltas.forEach((p,k)=>{const src=orig[k],t=transform(src.map((v,j)=>v+p[j])),d=t.map((v,j)=>Math.round((v-pos[k][j])*10000));if(d.some(v=>v!==0))sparse.push(k,...d);});targets[i]=pack(sparse);
}
const indices=doc.meshes[0].primitives.map(p=>({material:p.material,indices:pack(access(p.indices).flat(),false)}));
const data={source:'pixiv VRoid beta Base_Female, CC0',sha,count:pos.length,positions:pack(pos.flat().map(v=>v*10000)),uv:pack(uv.flat().map(v=>Math.max(0,Math.min(1,v))*65535),false),indices};
fs.writeFileSync(path.join(root,'vroid-head.js'),'export default '+JSON.stringify(data)+';\n');
for(let i=0;i<6;i++){const entries=Object.entries(targets).slice(i*5,(i+1)*5);fs.writeFileSync(path.join(root,'vroid-targets-'+i+'.js'),'export default '+JSON.stringify(Object.fromEntries(entries))+';\n');}
for(const id of [0,1,2,5,6,7]){
 const m=doc.materials[id],tex=doc.textures[m.pbrMetallicRoughness.baseColorTexture.index],img=doc.images[tex.source],v=doc.bufferViews[img.bufferView],src=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
 const {width:w,height:h}=await sharp(src).metadata(),ratio=Math.min(1,256/Math.max(w,h)),width=Math.round(w*ratio),height=Math.round(h*ratio),pixels=await sharp(src).resize(width,height,{fit:'fill'}).ensureAlpha().raw().toBuffer(),a=Buffer.alloc(width*height*2);
 for(let i=0,j=0;i<pixels.length;i+=4,j+=2){const [r,g,b,alpha]=pixels.subarray(i,i+4),l=Math.round(.2126*r+.7152*g+.0722*b);a[j]=id===2||id===3||id===4?255:id===7?Math.min(255,Math.round(l*1.13)):id===5?Math.round(255*Math.pow(l/255,.65)):l;a[j+1]=alpha;}
 // Split so sparse data/text chunks stay manageable in repository publishing.
 // Byte-pair PackBits. Quantize luminance/alpha to compress solid
 // regions while preserving painted details at mobile size.
 for(let i=0;i<a.length;i++){const v=a[i];a[i]=v===255?255:v===0?0:(v>>2)*4;}
 const pack=[],same=(i,j)=>a[2*i]===a[2*j]&&a[2*i+1]===a[2*j+1],run=i=>{let n=1;while(n<128&&i+n<a.length/2&&same(i,i+n))n++;return n;};
 for(let i=0;i<a.length/2;){let r=run(i);if(r>=3){pack.push(128+r-1,a[2*i],a[2*i+1]);i+=r;}else{let j=i+1;while(j-i<128&&j<a.length/2&&run(j)<3)j++;pack.push(j-i-1,...a.subarray(2*i,2*j));i=j;}}
 const enc=Buffer.from(pack),chunks=[];for(let i=0;i<enc.length;i+=36000)chunks.push(enc.subarray(i,i+36000).toString('base64'));
 fs.writeFileSync(path.join(root,'vroid-tex-'+id+'.js'),'export default '+JSON.stringify({width,height,chunks})+';\n');
}
console.log('Imported',pos.length,'authored vertices,',indices.reduce((s,p)=>s+Buffer.from(p.indices,'base64').length/6,0),'triangles; retained',Object.keys(targets).length,'source facial targets.');

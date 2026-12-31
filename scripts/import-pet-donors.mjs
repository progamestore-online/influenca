import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {Box3,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Pinned CC0 Poly Pizza exports of Quaternius's animated cat and dog.
const sources = [
  ['cat','842c5f96c480b9a7800994345ed83be5e9ba5fc8e18be633f2b7cfe09cf8fef7'],
  ['dog','4beaff05eca771dab58479316e410a721e5c04660169e5b6e231839855bbec2d'],
];

function readAtlas(png) {
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  if(png[24]!==8||png[25]!==6||png[28]!==0)throw Error('Expected a non-interlaced RGBA atlas');
  const parts=[];
  for(let offset=8;offset<png.length;){
    const count=png.readUInt32BE(offset),kind=png.toString('ascii',offset+4,offset+8);
    if(kind==='IDAT')parts.push(png.subarray(offset+8,offset+8+count));
    offset+=count+12;
  }
  const scan=inflateSync(Buffer.concat(parts)),stride=width*4;
  if(scan.length!==height*(stride+1))throw Error('Invalid atlas dimensions');
  const pixels=Buffer.alloc(height*stride);
  for(let y=0;y<height;y++){
    const row=y*(stride+1),filter=scan[row];
    for(let x=0;x<stride;x++){
      const at=y*stride+x,a=x>=4?pixels[at-4]:0,b=y?pixels[at-stride]:0,c=x>=4&&y?pixels[at-stride-4]:0;
      const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c);
      const correction=[0,a,b,(a+b)>>1,da<=db&&da<=dc?a:db<=dc?b:c][filter];
      pixels[at]=(scan[row+1+x]+correction)&255;
    }
  }
  return (u,v)=>{
    const x=Math.max(0,Math.min(width-1,Math.floor(u*width))),y=Math.max(0,Math.min(height-1,Math.floor(v*height)));
    return pixels.subarray((y*width+x)*4,(y*width+x)*4+3);
  };
}

// Weld coincident positions for smoothing while keeping UV/color seams intact.
function softenSilhouette(positions,indices){
 const groups=[],byPosition=new Map(),groupFor=[];
 for(let at=0;at<positions.length;at+=3){
  const point=positions.slice(at,at+3),key=point.map(Math.round).join('/');
  if(!byPosition.has(key)){byPosition.set(key,groups.length);groups.push({point,neighbors:new Set()});}
  groupFor.push(byPosition.get(key));
 }
 for(let i=0;i<indices.length;i+=3){
  const triangle=indices.slice(i,i+3).map(index=>groupFor[index]);
  for(let j=0;j<3;j++){
   const a=triangle[j],b=triangle[(j+1)%3];
   if(a!==b){groups[a].neighbors.add(b);groups[b].neighbors.add(a);}
  }
 }
 for(const weight of [.26,.15]){
  const updated=groups.map(({point,neighbors})=>point.map((value,axis)=>{
   if(!neighbors.size||(axis===1&&value<25))return value;
   const mean=[...neighbors].reduce((sum,n)=>sum+groups[n].point[axis],0)/neighbors.size;
   return value+(mean-value)*weight;
  }));
  groups.forEach((group,i)=>{group.point=updated[i];});
 }
 return groupFor.flatMap(i=>groups[i].point);
}

function pack16(values,signed){
  const bytes=Buffer.alloc(values.length*2);
  values.forEach((value,index)=>signed?bytes.writeInt16LE(Math.round(value),index*2):bytes.writeUInt16LE(value,index*2));
  return bytes.toString('base64');
}

for(const [index,[species,hash]] of sources.entries()){
  const input=await readFile(process.argv[index+2]);
  if(createHash('sha256').update(input).digest('hex')!==hash)throw Error('Unexpected '+species+' source bytes');
  const jsonLength=input.readUInt32LE(12),source=JSON.parse(input.subarray(20,20+jsonLength));
  const atlasView=source.bufferViews[source.images[0].bufferView];
  const atlasStart=28+jsonLength+(atlasView.byteOffset??0);
  const rgb=readAtlas(input.subarray(atlasStart,atlasStart+atlasView.byteLength));
  // Decode the rig without fetching or shipping its embedded image or unrelated clips.
  for(const mesh of source.meshes)for(const primitive of mesh.primitives)delete primitive.material;
  for(const key of ['materials','images','textures','samplers','animations'])delete source[key];
  const json=Buffer.from(JSON.stringify(source)),padded=(json.length+3)&~3,bin=20+jsonLength;
  const glb=Buffer.alloc(20+padded+input.length-bin,32);
  input.copy(glb,0,0,20);
  glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(padded,12);
  json.copy(glb,20);
  input.copy(glb,20+padded,bin);
  const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'');
  scene.updateMatrixWorld(true);
  let mesh;
  scene.traverse(object=>{if(object.isSkinnedMesh)mesh=object;});
  if(!mesh)throw Error('Pet skin missing');
  const g=mesh.geometry,bounds=new Box3().setFromObject(mesh,true),center=bounds.getCenter(new Vector3());
  const size=bounds.getSize(new Vector3()),scale=(species==='cat'?.57:.62)/size.y;
  const tail=mesh.skeleton.bones.find(bone=>bone.name==='Tail');
  const tailPivot=tail.getWorldPosition(new Vector3());
  const toLocal=point=>[(point.x-center.x)*scale,(point.y-bounds.min.y)*scale,(point.z-center.z)*scale];
  const pos=[],colors=[],tailWeights=[],point=new Vector3();
  for(let i=0;i<g.attributes.position.count;i++){
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
    pos.push(...toLocal(point).map(v=>v*16000));
    colors.push(...rgb(g.attributes.uv.getX(i),g.attributes.uv.getY(i)));
    let weight=0;
    for(const component of ['getX','getY','getZ','getW']){
      const bone=mesh.skeleton.bones[g.attributes.skinIndex[component](i)];
      if(bone===tail||bone.parent===tail)weight+=g.attributes.skinWeight[component](i);
    }
    tailWeights.push(Math.round(Math.min(1,weight)*255));
  }
  const indices=Array.from(g.index.array);
 const model={positions:pack16(softenSilhouette(pos,indices),true),indices:pack16(indices,false),
    colors:Buffer.from(colors).toString('base64'),tailWeights:Buffer.from(tailWeights).toString('base64'),
    tailPivot:toLocal(tailPivot).map(v=>Number(v.toFixed(5)))};
  await writeFile(new URL('../src/character-data/pet-'+species+'.js',import.meta.url),'export default '+JSON.stringify(model)+';\n');
  console.log(species,g.attributes.position.count,'vertices,',g.index.count/3,'triangles');
}

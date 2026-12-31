# Head-only CC0 derived asset. Data package is pinned by Wardrobe. No full body texture or geometry is shipped.
import array, base64, gzip, hashlib, json, struct, tarfile, sys, math, pathlib
source=pathlib.Path(sys.argv[1]); texture_dir=pathlib.Path(sys.argv[2]); out=pathlib.Path(__file__).resolve().parent.parent/'src/character-data'
expected='qgfC8Y6zxFBqHnEQpLPBw77ork592V7IMYHe+UEmNWWqC7qPsPvtYW8VvFeMNxkH7yOGXRmckuMUQL0u1udtGQ=='
assert base64.b64encode(hashlib.sha512(source.read_bytes()).digest()).decode()==expected, 'Incorrect data package'
archive=tarfile.open(source)
kinds={'Uint32Array':'I','Uint16Array':'H','Uint8Array':'B','Int16Array':'h','Float32Array':'f','Int8Array':'b','Int32Array':'i'}
def read(name):
 r=gzip.decompress(archive.extractfile('package/assets/'+name).read()); n=struct.unpack_from('<I',r,4)[0]; h=json.loads(r[8:8+n]); at=(8+n+3)&~3
 return h['meta'],{x['name']:array.array(kinds[x['type']],r[at+x['offset']:at+x['offset']+x['length']*struct.calcsize(kinds[x['type']])]) for x in h['arrays']}
m,a=read('base.pack'); mt,t=read('targets.pack'); eye_meta,eye=read('proxies/eyes_high-poly.pack')
targets=mt['targets'];p=list(a['positions'])
def target(name):
 if name not in targets:return {}
 s,n,scale=targets[name];idx=x=y=z=0;out={}
 for i in range(s,s+n):
  idx=(idx+t['idx'][i])&65535
  def signed(lo,hi):v=lo|(hi<<8);return v-65536 if v>=32768 else v
  x=((x+signed(t['xlo'][i],t['xhi'][i])+32768)&65535)-32768
  y=((y+signed(t['ylo'][i],t['yhi'][i])+32768)&65535)-32768
  z=((z+signed(t['zlo'][i],t['zhi'][i])+32768)&65535)-32768
  out[idx]=(x*scale,y*scale,z*scale)
 return out
def apply(pos,name,w):
 for i,d in target(name).items():
  for k in range(3):pos[i*3+k]+=d[k]*w
# Blend adult female geometry and stylize eye, cheek, nose and lips. Only head vertices below enter the asset.
for key in ['african','asian','caucasian']:apply(p,f'macrodetails/{key}-female-young',1/3)
apply(p,'macrodetails/universal-female-young-averagemuscle-averageweight',1)
apply(p,'head/head-oval',.22)
for side in ['l','r']:
 apply(p,f'eyes/{side}-eye-scale-incr',.64)
 apply(p,f'eyes/{side}-eye-height1-incr',.25)
 apply(p,f'cheek/{side}-cheek-bones-incr',.26)
apply(p,'nose/nose-scale-horiz-decr',.38);apply(p,'nose/nose-scale-vert-decr',.24)
apply(p,'mouth/mouth-scale-horiz-decr',.16);apply(p,'mouth/mouth-upperlip-volume-incr',.32);apply(p,'mouth/mouth-lowerlip-volume-incr',.25)
# Explicitly permit only vertices of actual head/neck faces. UV mesh duplicates are normal.
def weave(fv,fu,uvs,allowed=None):
 fromv=[]; uv=[]; index=[]; by={}
 for j in range(0,len(fv),4):
  cell=fv[j:j+4]
  if allowed is not None and not all(allowed(v) for v in cell):continue
  ids=[]
  for i,v in enumerate(cell):
   u=fu[j+i];key=(v,u)
   if key not in by: by[key]=len(fromv);fromv.append(v);uv.append((uvs[u*2],uvs[u*2+1]))
   ids.append(by[key])
  index.extend([ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]])
 return fromv,uv,index
fr,uv,idx=weave(a['faceVerts'],a['faceUVs'],a['uvs'],lambda v:a['regions'][v] in [0,1])
assert all(a['regions'][v] in (0,1) for v in fr)
# Keep the sculpted topology aligned to original Influenca head/neck pivots.
scale=(.445,.382,.355); origin=[0,7.28415,1.24535]
def convert(x,y,z): return ((x-origin[0])*scale[0],(y-origin[1])*scale[1],(z-origin[2])*scale[2])
def eye_position(pos,i):return tuple(sum(pos[eye['refs'][i*3+j]*3+k]*eye['weights'][i*3+j] for j in range(3))+eye['offsets'][i*3+k] for k in range(3))
ef,eu,ei=weave(eye['faceVerts'],eye['faceUVs'],eye['uvs'])
actual_eyes=[eye_position(p,i) for i in set(ef)]
origin[1]=(min(v[1] for v in actual_eyes)+max(v[1] for v in actual_eyes))/2
origin[2]=max(v[2] for v in actual_eyes)-.06
print('head verts',len(fr),'triangles',len(idx)//3,'eye verts',len(ef))
def bitmap(path):
 d=path.read_bytes(); at=struct.unpack_from('<I',d,10)[0]; _,w,h,_,bits,*_=struct.unpack_from('<IiiHHII',d,14)
 assert bits in (24,32); stride=((w*(bits//8)+3)//4)*4
 def sample(u,v):
  x=max(0,min(w-1,round(u*(w-1))));y=max(0,min(abs(h)-1,round((1-v)*(abs(h)-1))))
  if h>0:y=abs(h)-1-y
  off=at+y*stride+x*(bits//8);b,g,r=d[off:off+3];return [r,g,b]
 return sample
skin=bitmap(texture_dir/'source-skin.bmp');eyes=bitmap(texture_dir/'source-eyes.bmp')
# Vertex colors sampled only at head UVs. The player palette remains authoritative.
facecols=[skin(*pair) for pair in uv];eyecols=[eyes(*pair) for pair in eu]
def encode(kind,values): return base64.b64encode(array.array(kind,values).tobytes()).decode()
def svgq(v):return max(-32767,min(32767,round(v*10000)))
def vectors(pos,indices,resolve):return [svgq(c) for i in indices for c in convert(*resolve(pos,i))]
headpos=vectors(p,fr,lambda p,i:p[i*3:i*3+3]);eyepos=vectors(p,ef,eye_position)
def module(name,data): (out/(name+'.js')).write_text('export default '+json.dumps(data,separators=(',',':'))+';\n')
# Keep modules small enough to review; serialized immutable base and colors.
module('head-points',{'positions':encode('h',headpos),'colors':encode('B',[c for row in facecols for c in row])})
module('head-index',encode('H',idx))
module('eye-points',{'positions':encode('h',eyepos),'colors':encode('B',[c for row in eyecols for c in row]),'index':encode('H',ei)})
# Each control uses genuine source shape deltas. Sparse records are vertex id and signed local delta xyz.
pairs={
 'jawMorph':(['chin/chin-width-decr'],['chin/chin-width-incr']),
 'cheekMorph':([f'cheek/{x}-cheek-volume-decr' for x in 'lr'],[f'cheek/{x}-cheek-volume-incr' for x in 'lr']),
 'chinMorph':(['chin/chin-height-decr'],['chin/chin-height-incr']),
 'earMorph':([f'ears/{x}-ear-scale-decr' for x in 'lr'],[f'ears/{x}-ear-scale-incr' for x in 'lr']),
 'eyeWidthMorph':([f'eyes/{x}-eye-scale-decr' for x in 'lr'],[f'eyes/{x}-eye-scale-incr' for x in 'lr']),
 'eyeHeightMorph':([f'eyes/{x}-eye-height1-decr' for x in 'lr'],[f'eyes/{x}-eye-height1-incr' for x in 'lr']),
 'eyeSpacingMorph':([f'eyes/{x}-eye-trans-in' for x in 'lr'],[f'eyes/{x}-eye-trans-out' for x in 'lr']),
 'eyeTiltMorph':([f'eyes/{x}-eye-corner2-down' for x in 'lr'],[f'eyes/{x}-eye-corner2-up' for x in 'lr']),
 'noseWidthMorph':(['nose/nose-scale-horiz-decr'],['nose/nose-scale-horiz-incr']),
 'noseLengthMorph':(['nose/nose-scale-vert-decr'],['nose/nose-scale-vert-incr']),
 'noseDepthMorph':(['nose/nose-scale-depth-decr'],['nose/nose-scale-depth-incr']),
 'noseTipMorph':(['nose/nose-point-down'],['nose/nose-point-up']),
 'mouthWidthMorph':(['mouth/mouth-scale-horiz-decr'],['mouth/mouth-scale-horiz-incr']),
 'upperLipMorph':(['mouth/mouth-upperlip-volume-decr'],['mouth/mouth-upperlip-volume-incr']),
 'lowerLipMorph':(['mouth/mouth-lowerlip-volume-decr'],['mouth/mouth-lowerlip-volume-incr']),
 'mouthPositionMorph':(['mouth/mouth-trans-down'],['mouth/mouth-trans-up']),
 'smileMorph':(['mouth/mouth-angles-down'],['expression/units/caucasian/mouth-corner-puller']),
 'mouthOpenMorph':([],['expression/units/caucasian/mouth-open']),
 'browMorph':(['eyebrows/eyebrows-trans-down'],['eyebrows/eyebrows-trans-up']),
 'browAngleMorph':(['eyebrows/eyebrows-angle-down'],['eyebrows/eyebrows-angle-up']),
 'browLiftMorph':([f'expression/units/caucasian/eyebrows-{x}-down' for x in ['left','right']],[f'expression/units/caucasian/eyebrows-{x}-up' for x in ['left','right']]),
 'squintMorph':([f'eyes/{x}-eye-height1-decr' for x in 'lr'],[f'eyes/{x}-eye-height1-incr' for x in 'lr']),
}
def diff_for(names):
 q=p.copy()
 for n in names:apply(q,n,.76)
 def sparse(indices,before,after):
  arr=[]
  for i,j in enumerate(indices):
   v0=before(j);v1=after(j)
   d=[svgq((v1[k]-v0[k])*scale[k]) for k in range(3)]
   if any(d):arr.extend([i,*d])
  return encode('h',arr)
 return [sparse(fr,lambda j:p[3*j:3*j+3],lambda j:q[3*j:3*j+3]),sparse(ef,lambda j:eye_position(p,j),lambda j:eye_position(q,j))]
for k,(lo,hi) in pairs.items():module('morph-'+k,[diff_for(lo),diff_for(hi)])
print('bounds head',[(min(headpos[j::3]),max(headpos[j::3])) for j in range(3)],'eyes',[(min(eyepos[j::3]),max(eyepos[j::3])) for j in range(3)])
print('face colors median',sorted(facecols,key=lambda c:sum(c))[len(facecols)//2],'eyes color',eyecols[:5])
# Author-supplied long hair proxy fitted to the exact head and sampled alpha-strand texture.
# No geometry or texture from non-head body regions is exported.
import zlib
hair_meta,hair=read('proxies/hair_long01.pack')
hf,hu,hi=weave(hair['faceVerts'],hair['faceUVs'],hair['uvs'])
def hair_position(i):
 return tuple(sum(p[hair['refs'][i*3+j]*3+k]*hair['weights'][i*3+j] for j in range(3))+hair['offsets'][i*3+k] for k in range(3))
hairpos=[svgq(c) for v in hf for c in convert(*hair_position(v))]
# Export only compact typed data. UVs stored separately from vertices.
module('longhair-points',encode('h',hairpos))
module('longhair-index',encode('H',hi))
module('longhair-uv',encode('H',[max(0,min(65535,round(c*65535))) for pair in hu for c in pair]))
def png_rgba(path):
 data=path.read_bytes();at=8;blobs=[]
 while at<len(data):
  n=struct.unpack_from('>I',data,at)[0];kind=data[at+4:at+8];chunk=data[at+8:at+8+n];at+=n+12
  if kind==b'IHDR':w,h,bits,typ,_,_,interlace=struct.unpack('>IIBBBBB',chunk)
  if kind==b'IDAT':blobs.append(chunk)
 assert bits==8 and typ in (2,6) and interlace==0
 channels=4 if typ==6 else 3; raw=zlib.decompress(b''.join(blobs)); stride=w*channels;prev=bytearray(stride);result=bytearray();offset=0
 def paeth(a,b,c):
  p=a+b-c;pa=abs(p-a);pb=abs(p-b);pc=abs(p-c);return a if pa<=pb and pa<=pc else b if pb<=pc else c
 for _ in range(h):
  f=raw[offset];offset+=1; row=bytearray(raw[offset:offset+stride]);offset+=stride
  for j in range(stride):
   a=row[j-channels] if j>=channels else 0;b=prev[j];c=prev[j-channels] if j>=channels else 0
   row[j]=(row[j]+([0,a,b,(a+b)//2,paeth(a,b,c)][f]))&255
  for x in range(w):
   j=x*channels;r,g,b=row[j:j+3];alpha=row[j+3] if channels==4 else 255;gray=round((r*.3+g*.5+b*.2));result.extend([gray,alpha])
  prev=row
 return w,h,result
w,h,r=png_rgba(texture_dir/'source-longhair-small.png')
# Split into chunks under 45k text each. Grey values are normalized relative to visible strands.
weighted=[r[i] for i in range(0,len(r),2) if r[i+1]>160];mean=max(1,sum(weighted)/max(1,len(weighted)))
for i in range(0,len(r),2):r[i]=max(25,min(255,round(r[i]*170/mean)))
chunks=[r[i:i+24000] for i in range(0,len(r),24000)]
for i,c in enumerate(chunks):module('longhair-texture-'+str(i),encode('B',c))
module('longhair-meta',{'width':w,'height':h,'chunks':len(chunks)})
print('long hair',len(hf),'vertices',len(hi)//3,'triangles',w,h,'texture chunks',len(chunks))

# Additional licensed hair proxies from the same pinned MakeHuman data.
# Their authored UVs and texture alpha are maintained in the compact dictionaries.
import subprocess
variants={'bun':'hair_rehmanpolanski_hair_bun_brown','bob':'hair_toigo_curled_under_bob','ponytail':'hair_ponytail01','braids':'hair_elvs_double_mh_braid','curly':'hair_afro01','short':'hair_short02'}
for label,name in variants.items():
 meta,data=read('proxies/'+name+'.pack')
 assert all(n==4 for n in data['faceSizes']), name
 verts,uvs,indices=weave(data['faceVerts'],data['faceUVs'],data['uvs'])
 def fitted(i):return tuple(sum(p[data['refs'][i*3+j]*3+k]*data['weights'][i*3+j] for j in range(3))+data['offsets'][i*3+k] for k in range(3))
 positions=[svgq(c) for v in verts for c in convert(*fitted(v))]
 path=texture_dir/(label+'-original.png');path.write_bytes(archive.extractfile('package/assets/textures/'+meta['material']['diffuse']).read())
 thumb=texture_dir/(label+'-small.png');subprocess.run(['sips','-s','format','png','-Z','224',str(path),'--out',str(thumb)],check=True,stdout=subprocess.DEVNULL)
 w,h,pixels=png_rgba(thumb);visible=[pixels[i] for i in range(0,len(pixels),2) if pixels[i+1]>160];mean=max(1,sum(visible)/max(1,len(visible)))
 for j in range(0,len(pixels),2):pixels[j]=max(20,min(255,round(pixels[j]*163/mean)))
 module('hair-'+label,{'positions':encode('h',positions),'uv':encode('H',[max(0,min(65535,round(x*65535))) for pair in uvs for x in pair]),'index':encode('H',indices),'texture':encode('B',pixels),'width':w,'height':h})
 print('hair variant',label,len(verts),len(indices)//3,w,h)
# Authored MakeHuman eyelash rim anchors, fitted to the same head with its
# source reference weights retained. The renderer grows original editable
# tapered strands from these anchors rather than approximating the eye rim.
_,lash=read('proxies/eyelashes_eyelashes02.pack')
def lash_fit(i):return convert(*[sum(p[lash['refs'][i*3+j]*3+k]*lash['weights'][i*3+j] for j in range(3))+lash['offsets'][i*3+k] for k in range(3)])
face_indices={}
for i,v in enumerate(fr):face_indices.setdefault(v,i)
def face_index(v):
 if v in face_indices:return face_indices[v]
 q=p[v*3:v*3+3];return min(range(len(fr)),key=lambda i:sum((p[fr[i]*3+k]-q[k])**2 for k in range(3)))
def lash_anchor(i):return {'p':list(lash_fit(i)),'refs':[face_index(lash['refs'][i*3+j]) for j in range(3)],'weights':[lash['weights'][i*3+j] for j in range(3)]}
upper=[21,24,20,19,18,1,0,2,3,4,5,6,7];lower=[21,23,17,16,15,14,13,12,11,10,9,7]
all_lash=[lash_fit(i) for i in range(len(lash['refs'])//3)]
def mirror(i):
 x,y,z=all_lash[i];return min((j for j,v in enumerate(all_lash) if v[0]<0),key=lambda j:sum((a-b)**2 for a,b in zip(all_lash[j],(-x,y,z))))
module('lash-roots',[{'upper':[lash_anchor(mirror(i)) for i in upper],'lower':[lash_anchor(mirror(i)) for i in lower]},{'upper':[lash_anchor(i) for i in upper],'lower':[lash_anchor(i) for i in lower]}])
# Brow centerline anchors from the authored MakeHuman eyebrow001 proxy.
_,brow=read('proxies/eyebrows_eyebrow001.pack')
def brow_fit(i):return convert(*[sum(p[brow['refs'][i*3+j]*3+k]*brow['weights'][i*3+j] for j in range(3))+brow['offsets'][i*3+k] for k in range(3)])
brow_points=[brow_fit(i) for i in range(len(brow['refs'])//3)]
centerline=[59,58,48,49,50,51,52,53,54,55,56,57]
def brow_anchor(i):return {'p':list(brow_points[i]),'refs':[face_index(brow['refs'][i*3+j]) for j in range(3)],'weights':[brow['weights'][i*3+j] for j in range(3)]}
def mirror_brow(i):
 x,y,z=brow_points[i];return min((j for j,v in enumerate(brow_points) if v[0]<0),key=lambda j:sum((a-b)**2 for a,b in zip(brow_points[j],(-x,y,z))))
module('brow-roots',[[brow_anchor(mirror_brow(i)) for i in centerline],[brow_anchor(i) for i in centerline]])

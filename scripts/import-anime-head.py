#!/usr/bin/env python3
"""Bake a CC0 anime head's smooth face surface into our existing vertex order.
Input: Mint anime-head-base-mesh.glb, original downloaded asset.
Output: compact signed millipoint Z displacements for existing licensed head.
No source mesh, texture, or new runtime download is required. Original morph
indices, eyelid rims and mouth geometry are intentionally retained.
"""
from pathlib import Path
import base64,hashlib,json,math,struct,sys
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]).read_bytes()
SAMPLE_SHA='fde25ee53a0b125c1e181fe2883b0ae108251e25e1f679c7b53edc296d7360b2'
assert hashlib.sha256(source).hexdigest()==SAMPLE_SHA,'Donor bytes changed; recheck source'
assert source[:4]==b'glTF'
size=struct.unpack_from('<I',source,12)[0]
doc=json.loads(source[20:20+size]);data=memoryview(source)[28+size:]
prim=doc['meshes'][0]['primitives'][0]
def array(i,fmt):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];off=v.get('byteOffset',0)+a.get('byteOffset',0)
 return list(struct.iter_unpack(fmt,data[off:off+a['count']*struct.calcsize(fmt)]))
def aligned_y(y):
 # Landmarks: neck base, chin, lip seam, eye centre, crown.
 pts=[(-.942,-.604),(-.44,-.38),(-.28,-.238),(.12,0),(.953,.405)]
 for (a,b),(c,d) in zip(pts,pts[1:]):
  if y<=c:return b+(d-b)*(y-a)/(c-a)
 return .405
verts=[(x*.58,aligned_y(y),z*.52-.235) for x,y,z in array(prim['attributes']['POSITION'],'<fff')]
indices=[i[0] for i in array(prim['indices'],'<I')]
grid={};cell=.035
for k in range(0,len(indices),3):
 a,b,c=(verts[indices[k+i]] for i in range(3))
 for x in range(math.floor(min(a[0],b[0],c[0])/cell),math.floor(max(a[0],b[0],c[0])/cell)+1):
  for y in range(math.floor(min(a[1],b[1],c[1])/cell),math.floor(max(a[1],b[1],c[1])/cell)+1):
   grid.setdefault((x,y),[]).append((a,b,c))
def sample(x,y):
 zmax=None
 for a,b,c in grid.get((math.floor(x/cell),math.floor(y/cell)),[]):
  den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-10:continue
  u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;w=1-u-v
  if min(u,v,w)>=-1e-5:
   z=u*a[2]+v*b[2]+w*c[2];zmax=z if zmax is None else max(zmax,z)
 return zmax
def ease(x):
 t=max(0,min(1,x));return t*t*(3-2*t)
def gaussian(x,s):return math.exp(-(x/s)**2)
head_json=json.loads((root/'src/character-data/head-points.js').read_text().split('export default',1)[1].strip().rstrip(';'))
head=list(struct.iter_unpack('<hhh',base64.b64decode(head_json['positions'])))
out=[];nonzero=0
for x,y,z in head:
 x/=10000;y/=10000;z/=10000
 target=sample(abs(x),y) # symmetrize donor, no asymmetric identity drift
 # Broad facial surfaces only; respect mouth, eyelid anchors, nose nostrils,
 # ears, rear skull, hairline and the existing cut-neck attachment.
 front=ease((z+.055)/.13)*ease((y+.35)/.11)*ease((.28-y)/.12)*ease((.235-abs(x))/.10)
 eyes=gaussian(abs(x)-.127,.086)*gaussian(y,.048)
 mouth=gaussian(x,.079)*gaussian(y+.24,.058)
 nose=gaussian(x,.037)*gaussian(y+.108,.048)
 w=front*(1-.95*eyes)*(1-.96*mouth)*(1-.68*nose)
 delta=0 if target is None else max(-.014,min(.032,target-z))*w*.94
 q=round(delta*10000);out.append(q);nonzero+=q!=0
# Feather the displacement across the source mesh to avoid a visible
# interpolation ridge where a static donor meets our editable facial mesh.
head_indices=struct.unpack('<'+'H'*(len(base64.b64decode(json.loads((root/'src/character-data/head-index.js').read_text().split('export default',1)[1].strip().rstrip(';'))))//2),base64.b64decode(json.loads((root/'src/character-data/head-index.js').read_text().split('export default',1)[1].strip().rstrip(';'))))
adj=[set() for _ in head]
for i in range(0,len(head_indices),3):
 face=head_indices[i:i+3]
 for a,b in zip(face,face[1:]+face[:1]):adj[a].add(b);adj[b].add(a)
groups={}
for i,p in enumerate(head):groups.setdefault(p,[]).append(i)
for _ in range(8):
 out=[.64*v+.36*sum(out[j] for j in adj[i])/len(adj[i]) if adj[i] else v for i,v in enumerate(out)]
 for ids in groups.values():
  mean=sum(out[i] for i in ids)/len(ids)
  for i in ids:out[i]=mean
out=[round(v) for v in out]
packed=base64.b64encode(struct.pack('<'+'h'*len(out),*out)).decode()
(root/'src/character-data/anime-head-delta.js').write_text('export default '+json.dumps({'source':'Mint Anime Head Base Mesh CC0','sha256':SAMPLE_SHA,'count':len(out),'z':packed},separators=(',',':'))+';\n')
print('retargeted',nonzero,'of',len(out),'head vertices; signed depth range',min(out),max(out))

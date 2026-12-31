"""Create compact recolorable bag-body meshes from the licensed public source GLBs.
Usage: python3 scripts/import-bag-donors.py <download-directory>
Only shell surfaces are retained; baked handles and locks are omitted so live
controls can independently replace them.
"""
import base64,hashlib,json,struct,sys,collections
from pathlib import Path
DIR=Path(sys.argv[1]); OUT=Path(__file__).resolve().parent.parent/'src'/'character-data'
SOURCES=[('structuredFlap','black-leather-handbag','03a099dcec055bcc3133212e24e483c182d954034e94e97b84f2b58225755543',21),
 ('topHandleBody','grab-handbag','e7742c22f6c92d6e49104c94ec1a144f6587d7d26b556c5ee39483020fe879bf',0),
 ('softTote','canvas-tote-bag','92b862b27a80f8046816f47042bd5498384f235a417df32604d39fb87fad3965',22)]
def extract(slug,pin,grid):
 b=(DIR/(slug+'.glb')).read_bytes();assert hashlib.sha256(b).hexdigest()==pin
 l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);data=memoryview(b)[28+l:]
 p=j['meshes'][0]['primitives'][0]
 def arr(i,fmt):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];off=v.get('byteOffset',0)+a.get('byteOffset',0);size=struct.calcsize(fmt)
  assert v.get('byteStride',size)==size
  return list(struct.iter_unpack(fmt,data[off:off+a['count']*size]))
 verts=arr(p['attributes']['POSITION'],'<fff');normals=arr(p['attributes']['NORMAL'],'<fff')
 ix=[i[0] for i in arr(p['indices'],'<H' if j['accessors'][p['indices']]['componentType']==5123 else '<I')]
 faces=list(zip(ix[::3],ix[1::3],ix[2::3]))
 material=[]
 if slug=='grab-handbag':
  # The artist modeled 16 disconnected pieces. Identify the two principal
  # leather shells by their stable welded component sizes and omit the
  # handle, rings, prefabricated lock and feet.
  keys=[tuple(round(x,4) for x in pt) for pt in verts];parent={k:k for k in keys}
  def root(k):
   while parent[k]!=k:parent[k]=parent[parent[k]];k=parent[k]
   return k
  for a,b,c in faces:parent[root(keys[b])]=root(keys[a]);parent[root(keys[c])]=root(keys[a])
  sizes=collections.Counter(root(k) for k in keys)
  selected={k:v for k,v in sizes.items() if v in [1012,799]}
  assert len(selected)==2, selected
  faces=[f for f in faces if root(keys[f[0]]) in selected]
  material=[1 if selected[root(keys[f[0]])]==1012 else 0 for f in faces]
  # Remove the small baked turn-lock relief from the independent flap.
  verts=[(x,y,min(z,.071-.061*y)) if abs(x)<.036 and .058<y<.119 and z>0 else (x,y,z) for x,y,z in verts]
 else:
  # Remove the handle above the cropped bag opening. These meshes have
  # one connected shell. The authored rolled top closure conceals the cut.
  limit=.295 if slug=='black-leather-handbag' else .205
  faces=[f for f in faces if max(verts[i][1] for i in f)<=limit]
  material=[0]*len(faces)
  if slug=='black-leather-handbag':
   # Neutralize the baked front clasp while keeping its flap geometry.
   def clamp(v):
    x,y,z=v
    if abs(x)<.24 and -.29<y<.13 and z>.0:
     top=.30 if y<-.18 else .28+(max(-.18,min(.15,y))+.18)*(-.07/.33)
     z=min(z,top)
    return x,y,z
   verts=[clamp(v) for v in verts]
 used=sorted(set(i for f in faces for i in f));lo=[min(verts[i][q] for i in used) for q in range(3)];hi=[max(verts[i][q] for i in used) for q in range(3)]
 coords={i:tuple(2*(verts[i][q]-lo[q])/(hi[q]-lo[q])-1 for q in range(3)) for i in used}
 if grid:
  buckets={};keys={}
  for i in used:
   v=coords[i];nrm=normals[i];k=tuple(round(c*grid/2) for c in v);bucket=buckets.setdefault(k,[])
   hit=next((q for q,a in enumerate(bucket) if sum(x*y for x,y in zip(a,nrm))>.35),None)
   if hit is None:hit=len(bucket);bucket.append(nrm)
   keys[i]=(*k,hit)
 else:keys={i:(i,) for i in used}
 clusters={};mapidx={}
 for i in used:
  k=keys[i];v=coords[i]
  if k not in clusters:clusters[k]=[0,0,0,0];mapidx[k]=len(mapidx)
  c=clusters[k]
  for q in range(3):c[q]+=v[q]
  c[3]+=1
 points=[tuple(c[i]/c[3] for i in range(3)) for c in clusters.values()]
 tris=[[],[]];seen=set()
 for face,part in zip(faces,material):
  f=tuple(mapidx[keys[i]] for i in face);key=tuple(sorted(f))
  if len(set(f))<3 or key in seen:continue
  seen.add(key);tris[part].extend(f)
 encode=lambda b:base64.b64encode(b).decode()
 pos=encode(struct.pack('<'+'h'*len(points)*3,*[round(x*16000) for point in points for x in point]))
 return dict(positions=pos,parts=[encode(struct.pack('<'+'H'*len(t),*t)) for t in tris],triangles=sum(map(len,tris))//3)
with (OUT/'bag-donors.js').open('w') as f:
 f.write('// Auto-generated licensed bag-body geometry; see scripts/import-bag-donors.py.\n')
 for name,slug,pin,grid in SOURCES:
  model=extract(slug,pin,grid);file='bag-'+slug+'.js'
  (OUT/file).write_text('// CC0 public source surface. See BAGS.md and pinned importer.\nexport const '+name+'='+json.dumps(model,separators=(',',':'))+';\n')
  f.write('export {'+name+"} from './"+file+"';\n");print(name,model['triangles'],'triangles')

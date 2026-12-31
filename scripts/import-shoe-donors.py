"""Convert the Mint CC0 sneaker GLBs to compact recolorable geometry.
Usage: python3 scripts/import-shoe-donors.py <download-directory>
No private files, textures or external dependencies are needed.
"""
import base64, hashlib, json, struct, sys
from pathlib import Path
DIR=Path(sys.argv[1]); OUT=Path(__file__).resolve().parent.parent/'src'/'character-data'/'shoe-donors.js'
SOURCES=[
 ('whiteLeatherSneaker','white-leather-sneaker','e6ad28679ef35f1e37cef6f94d3ea385e2c3ea9884caa7eb3550f99cb4ee320c',30,.28),
 ('highTopTrainer','high-top-basketball-sneaker','5ab276561ec0587ebf5f2dc00e18bbd8ec0a791111ea6d4c21712ccaab41c375',28,.19),
 ('stilettoPump','black-high-heel-shoe','41260a2dcda5996acc4c1da8bda6d5a71474bcde5a075da2fb077b7f81062ca1',42,.06),
 ('balletFlat','pink-ballet-flat','6072f31417c5cb02cc741b3990417c075022d601afd41ef208cd2264a5e3eacc',40,.12),
 ('ankleBoot','black-ankle-boot','effa66cde8ab89108ee551695481ad181c587cd2e618f0bfa2a593842a1921d7',30,.075),
]
def extract(name,slug,sha,grid,sole):
 b=(DIR/(slug+'.glb')).read_bytes()
 assert hashlib.sha256(b).hexdigest()==sha, 'Source hash mismatch: '+slug
 l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);data=memoryview(b)[28+l:]
 p=j['meshes'][0]['primitives'][0]
 def arr(i,fmt):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']]
  off=v.get('byteOffset',0)+a.get('byteOffset',0);size=struct.calcsize(fmt)
  assert v.get('byteStride',size)==size
  return list(struct.iter_unpack(fmt,data[off:off+a['count']*size]))
 verts=arr(p['attributes']['POSITION'],'<fff');ids=[i[0] for i in arr(p['indices'],'<I')]
 # Voxel average of the source surface; preserve winding and remove duplicate faces.
 normals=arr(p['attributes']['NORMAL'],'<fff')
 # Thin shoe walls may share a voxel; keep surfaces with opposed normals
 # apart (otherwise interior and exterior collapse into z-fighting).
 buckets={};keys=[]
 for v,nrm in zip(verts,normals):
  k=tuple(round(c*grid/2) for c in v);bucket=buckets.setdefault(k,[])
  hit=next((i for i,a in enumerate(bucket) if sum(x*y for x,y in zip(a,nrm))>.50),None)
  if hit is None:hit=len(bucket);bucket.append(nrm)
  keys.append((*k,hit))
 clusters={};mapidx={}
 for k,v in zip(keys,verts):
  if k not in clusters:clusters[k]=[0,0,0,0];mapidx[k]=len(mapidx)
  c=clusters[k]
  for i in range(3):c[i]+=v[i]
  c[3]+=1
 merged=[tuple(c[i]/c[3] for i in range(3)) for c in clusters.values()]
 lo=[min(v[i] for v in merged) for i in range(3)];hi=[max(v[i] for v in merged) for i in range(3)]
 # x symmetric extent, y from base to collar, z from heel to toe.
 lim=max(abs(lo[0]),abs(hi[0]))
 normalized=[(v[0]/lim,(v[1]-lo[1])/(hi[1]-lo[1]),(v[2]-lo[2])/(hi[2]-lo[2])) for v in merged]
 triangles=[[],[],[]];seen=set()
 for i in range(0,len(ids),3):
  face=tuple(mapidx[keys[k]] for k in ids[i:i+3]);key=tuple(sorted(face))
  if len(set(face))<3 or key in seen:continue
  seen.add(key)
  y=sum(normalized[k][1] for k in face)/3
  if slug=='black-ankle-boot' and y>.59:continue
  part=0 if y>=sole else 1 if y>.070 else 2
  triangles[part].extend(face)
 adj=[set() for _ in normalized]
 for ts in triangles:
  for i in range(0,len(ts),3):
   a,b,c=ts[i:i+3];adj[a].update((b,c));adj[b].update((a,c));adj[c].update((a,b))
 for _ in range(2):
  normalized=[tuple(v*.97+.03*sum(normalized[k][q] for k in adj[i])/len(adj[i]) for q,v in enumerate(p)) if adj[i] else p for i,p in enumerate(normalized)]
 packed=struct.pack('<'+'h'*len(normalized)*3,*[round(v*16000) for point in normalized for v in point])
 faces=[base64.b64encode(struct.pack('<'+'H'*len(t),*t)).decode() for t in triangles]
 return dict(positions=base64.b64encode(packed).decode(),parts=faces,sole=sole,triangles=sum(map(len,triangles))//3)
with OUT.open('w') as f:
 f.write('// Auto-generated from CC0 Mint GLB models. Reproduce with scripts/import-shoe-donors.py.\n')
 for spec in SOURCES:
  model=extract(*spec);file='shoe-'+spec[1]+'.js'
  (OUT.parent/file).write_text('// Mint CC0 original geometry; source and hash in scripts/import-shoe-donors.py.\nexport const '+spec[0]+'='+json.dumps(model,separators=(',',':'))+';\n')
  f.write('export {'+spec[0]+"} from './"+file+"';\n")
  print(spec[0],model['triangles'],'triangles')

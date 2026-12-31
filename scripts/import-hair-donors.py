"""Extract original CC0 Mint hair cap and lock curve rings, never the head.
Reproduce: python3 scripts/import-hair-donors.py <download-directory>
The source mesh has independent UV rings per strand. Select diverse original
strands and retain their ring centers and elliptical section axes, not a voxel
approximation. Runtime cubic interpolation produces smooth sculpted locks.
"""
import base64, hashlib, json, math, struct, sys, collections
from pathlib import Path
DIR=Path(sys.argv[1]); OUT=Path(__file__).resolve().parents[1]/'src'/'character-data'
SOURCES=[
 ('waves','long-wavy-hairstyle','5621b1279067fd8ed4647176c2f35bf2541692a79b96714686da24dd52ebca54',90,24,1.37),
 ('ponytail','high-ponytail-hairstyle','0b6cb122ffee7fcf42140e808fdaece4a6b4fb802437018c85022fe6262c28f7',83,19,1.27),
 ('longBob','long-bob-hairstyle','99b884606f0b404c70ea4ffd512ae2e44fbbfb396567abe1b019da03a5b753d8',94,18,1.38),
 ('curls','short-curly-bob-hairstyle','d0a429cfd5113a42534e90d7a8a5c1351fa22d83a66432c26e1f6b82bd409c29',70,34,1.38),
]
def center(points):
 return tuple(sum(v[i] for v in points)/len(points) for i in range(3))
def vsub(a,b):return tuple(x-y for x,y in zip(a,b))
def vscale(a,s):return tuple(x*s for x in a)
def dist(a,b):return sum((x-y)**2 for x,y in zip(a,b))
def pack(arr,kind='h'):
 return base64.b64encode(struct.pack('<'+kind*len(arr),*arr)).decode()
def js(path,d):path.write_text('export default '+json.dumps(d,separators=(',',':'))+';\n')
def fit(p):
 x,y,z=p
 # Align the common source head dimensions to the game skull, and compress
 # the length below shoulders separately. Source head is reference only.
 cy=y*3.72+.013
 if cy<-.34:cy=-.34+(cy+.34)*.87
 return (x*4.32,cy,z*4.12-.237)
def extract(key,slug,sha,limit,segments,full):
 b=(DIR/(slug+'.glb')).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,slug
 n=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+n]);data=b[28+n:]
 assert doc['meshes'][0]['name']=='Hair' and doc['meshes'][1]['name']=='Head'
 p=doc['meshes'][0]['primitives'][0]
 def arr(i,fmt):
  a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];off=v.get('byteOffset',0)+a.get('byteOffset',0);lz=struct.calcsize(fmt);assert v.get('byteStride',lz)==lz
  return list(struct.iter_unpack(fmt,data[off:off+a['count']*lz]))
 pos=[fit(v)for v in arr(p['attributes']['POSITION'],'<fff')];uv=arr(p['attributes']['TEXCOORD_0'],'<ff');ix=[i[0]for i in arr(p['indices'],'<H')]
 pa=list(range(len(pos)))
 def find(a):
  while a!=pa[a]:pa[a]=pa[pa[a]];a=pa[a]
  return a
 def union(a,b):pa[find(b)]=find(a)
 for i in range(0,len(ix),3):a,b,c=ix[i:i+3];union(a,b);union(a,c)
 groups=collections.defaultdict(list)
 for i in range(len(pos)):groups[find(i)].append(i)
 cap=max(groups.values(),key=len);capset=set(cap);idxmap={v:i for i,v in enumerate(cap)}
 cp=[pos[i] for i in cap];cx=[idxmap[v] for i in range(0,len(ix),3)if ix[i] in capset for v in ix[i:i+3]]
 cuv=[uv[i] for i in cap]
 locks=[]
 for ids in groups.values():
  if len(ids)<20 or ids is cap:continue
  bands=collections.defaultdict(list)
  for i in ids:bands[round(uv[i][1],5)].append(i)
  rings=[]
  for ids2 in [bands[v]for v in sorted(bands)]:
   if len(ids2)<4:continue
   ids2=sorted(ids2,key=lambda i:uv[i][0]);uniq=[]
   for i in ids2:
    if not any(dist(pos[i],pos[k])<1e-10 for k in uniq):uniq.append(i)
   if len(uniq)<3:continue
   pts=[pos[i]for i in uniq];c=center(pts);a=vsub(pts[0],c);q=len(pts)*.25;k=int(q);f=q-k
   p1=tuple(pts[k][j]*(1-f)+pts[(k+1)%len(pts)][j]*f for j in range(3));bb=vsub(p1,c)
   rings.append(tuple(c)+tuple(a)+tuple(bb))
  if len(rings)<4:continue
  mid=rings[len(rings)//2];sig=tuple(rings[0][:3])+tuple(mid[:3])+tuple(rings[-1][:3])
  length=sum(math.sqrt(dist(a[:3],b[:3])) for a,b in zip(rings,rings[1:]))
  locks.append((sig,length,rings))
 # Diverse locks selected by farthest point sampling over root, mid and tip.
 # Short inner cap strands are still represented rather than only end lengths.
 chosen=[max(range(len(locks)),key=lambda i:locks[i][1])];score=[float('inf')]*len(locks)
 while len(chosen)<min(limit,len(locks)):
  prev=locks[chosen[-1]][0]
  for i,l in enumerate(locks):score[i]=min(score[i],dist(l[0],prev))
  for i in chosen:score[i]=-1
  chosen.append(max(range(len(locks)),key=lambda i:score[i]))
 # Store cap and original lock rings, split by groups of 20 to keep each source file small.
 prefix='hairstyle-'+slug
 js(OUT/(prefix+'-cap.js'),dict(positions=pack([round(max(-3.27,min(3.27,v))*10000)for pt in cp for v in pt]),index=pack(cx,'H'),uv=pack([round(max(0,min(1,v))*65535)for pt in cuv for v in pt],'H')))
 lockdata=[]
 for i in chosen:
  rings=locks[i][2]
  # Keep each fitting ring. Compensate selected-strand density while
  # keeping exact root and narrow ends.
  vals=[]
  for k,ring in enumerate(rings):
   t=k/(len(rings)-1);g=1+(full-1)*math.sin(math.pi*t)**.5
   vals.extend([round(v*10000) for v in ring[:3]]+[round(v*10000*g)for v in ring[3:]])
  lockdata.append(pack(vals))
 fn=[]
 for i in range(0,len(lockdata),20):
  name=prefix+'-locks-'+str(i//20)+'.js';js(OUT/name,lockdata[i:i+20]);fn.append(name)
 index=OUT/(prefix+'.js');index.write_text("import cap from './"+prefix+"-cap.js';\n"+''.join("import l"+str(i)+" from './"+n+"';\n" for i,n in enumerate(fn))+"export default {cap,locks:["+','.join('...l'+str(i)for i in range(len(fn)))+"],segments:"+str(segments)+",source:"+json.dumps(slug)+",sha:"+json.dumps(sha)+"};\n")
 print(slug,'source locks',len(locks),'retained',len(chosen),'cap triangles',len(cx)//3,'sections',segments)
for spec in SOURCES:extract(*spec)

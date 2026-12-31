"""Extract only a verified CC0 VRoid beta Base_Female right hand.
Run: python3 scripts/import-vroid-hand.py /path/to/vroid-base-female.vrm
"""
import sys, json, struct, hashlib, base64
from pathlib import Path
raw=Path(sys.argv[1]).read_bytes()
sha=hashlib.sha256(raw).hexdigest()
assert sha=='1995f174f6c8f2211f3c56c9e5fe4f9daf27ee5e648f129479582a259238149b'
length=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+length]); binary=raw[28+length:]
assert doc['extensions']['VRM']['meta']['licenseName']=='CC0' and doc['meshes'][1]['name']=='Body.baked'
def access(i):
 a=doc['accessors'][i]; v=doc['bufferViews'][a['bufferView']]; typ={5126:'f',5125:'I',5123:'H',5121:'B'}[a['componentType']];step={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];fmt='<'+typ*step; sz=struct.calcsize(fmt)
 return [struct.unpack_from(fmt,binary,v.get('byteOffset',0)+a.get('byteOffset',0)+j*v.get('byteStride',sz)) for j in range(a['count'])]
parts=doc['meshes'][1]['primitives']; attrs=parts[0]['attributes']
P,N,J,W=[access(attrs[k]) for k in ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0']]
parents={child:i for i,node in enumerate(doc['nodes']) for child in node.get('children',[])}
def glob(i):return tuple(sum(x) for x in zip(doc['nodes'][i].get('translation',(0,0,0)),glob(parents[i]) if i in parents else (0,0,0)))
wrist=glob(42)
def transform(p):
 x,y,z=(p[i]-wrist[i] for i in range(3))
 return (z*1.45,-x*1.45,y*1.55)
p=[];j=[];w=[];n=[];faces=[];remap={}
for outer in parts:
 if outer['material']!=9:continue
 ids=[i[0] for i in access(outer['indices'])]
 for i in range(0,len(ids),3):
  tri=ids[i:i+3]
  if min(P[k][0] for k in tri)<.519:continue
  for k in tri:
   if k not in remap:
    pt=transform(P[k]); norm=(N[k][2]/1.45,-N[k][0]/1.45,N[k][1]/1.55)
    keys=[max(0,min(20,doc['skins'][1]['joints'][b]-42)) for b in J[k]]
    remap[k]=len(p); p.append(pt); n.append(norm); j.append(keys); w.append(W[k])
  faces.extend(remap[k] for k in reversed(tri))
def pack(values,fmt,scale=1):
 vals=[round(v*scale) for v in values];return base64.b64encode(struct.pack('<'+fmt*len(vals),*vals)).decode()
def flat(data):return [x for v in data for x in v]
payload={'source':'pixiv VRoid beta Base_Female, CC0; hand-only','sha':sha,'count':len(p),'positions':pack(flat(p),'h',60000),'normals':pack(flat(n),'h',32767),'joints':pack(flat(j),'B'),'weights':pack(flat(w),'B',255),'index':pack(faces,'H'),'bones':[transform(glob(i)) for i in range(42,63)]}
Path(__file__).resolve().parents[1].joinpath('src/character-data/vroid-hand.js').write_text('export default '+json.dumps(payload,separators=(',',':'))+';\n')
print('Extracted',len(p),'vertices,',len(faces)//3,'triangles',len(payload['bones']),'bone landmarks')

// Authored meshes duplicate vertices at UV boundaries. Calculate smooth
// normals across those coincident vertices without welding UVs or morph data.
export function smoothSeamNormals(geometry){
 geometry.computeVertexNormals();const p=geometry.attributes.position,n=geometry.attributes.normal,groups=new Map();
 for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*10000)).join(',');const group=groups.get(key)??{vertices:[],x:0,y:0,z:0};group.vertices.push(i);group.x+=n.getX(i);group.y+=n.getY(i);group.z+=n.getZ(i);groups.set(key,group);}
 for(const g of groups.values()){if(g.vertices.length<2)continue;const l=Math.hypot(g.x,g.y,g.z);if(l<.001)continue;for(const i of g.vertices)n.setXYZ(i,g.x/l,g.y/l,g.z/l);}n.needsUpdate=true;return geometry;
}

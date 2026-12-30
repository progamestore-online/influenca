import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clothes, defaultLook, defaultShot, draw as drawFlat } from '../public/studio.js';
export { photoFilters, photoEffects, lightPresets } from '../public/safe-content.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const geometry={ sphere:new THREE.SphereGeometry(1,48,32), box:new THREE.BoxGeometry(1,1,1), cylinder:new THREE.CylinderGeometry(1,1,1,40), torus:new THREE.TorusGeometry(1,.055,12,48), tuft:new THREE.SphereGeometry(1,7,5) };
function surface(color, roughness=.43, metalness=0, coat=.15){
 return new THREE.MeshPhysicalMaterial({color,roughness,metalness,clearcoat:coat,clearcoatRoughness:.2});
}
function mesh(parent, geo, mat, pos, scale, rotation){
 const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(scale)m.scale.set(...scale);if(rotation)m.rotation.set(...rotation);
 m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const ell=(p,m,pos,scale,rot)=>mesh(p,geometry.sphere,m,pos,scale,rot);
const box=(p,m,pos,scale,rot)=>mesh(p,geometry.box,m,pos,scale,rot);
function line(p,mat,points,r=.012){
 const curve=new THREE.CatmullRomCurve3(points.map(a=>V(...a)));
 return mesh(p,new THREE.TubeGeometry(curve,Math.max(12,points.length*6),r,10,false),mat,[0,0,0]);
}
function segment(p,mat,a,b,ra,rb){
 const start=V(...a),end=V(...b),delta=end.clone().sub(start);
 const m=mesh(p,new THREE.CylinderGeometry(rb,ra,delta.length(),28),mat,start.clone().add(end).multiplyScalar(.5).toArray());
 m.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());return m;
}
function shapeLathe(p,m,points,position,scale){
 // Smooth a shaped silhouette with rounded transitions rather than cylindrical body pieces.
 const v=points.map(a=>new THREE.Vector2(a[0],a[1]));
 return mesh(p,new THREE.LatheGeometry(v,56),m,position,scale);
}
function roundedSquare(p,m,pos,w,h,d){
 return ell(p,m,pos,[w/2,h/2,d/2]);
}
function ring(p,m,pos,sz,rot=[0,0,0]){return mesh(p,geometry.torus,m,pos,[sz,sz,sz],rot);}
function selected(key,look){ return (clothes[key][look[key]]??clothes[key][0])[1]; }
// A fixed, procedural textile, sampled on the actual 3D jacket. No generated feed images or uploads.
let plushTexture;
function plushMaterial(){
 if(!plushTexture){
   const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
   ctx.fillStyle='#c9c9c9';ctx.fillRect(0,0,256,256);let seed=321;
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   for(let i=0;i<5500;i++){const x=rand()*256,y=rand()*256,g=95+Math.floor(rand()*160);ctx.strokeStyle='rgb('+g+','+g+','+g+')';ctx.lineWidth=.5+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+3,y-2,x+4+rand()*4,y-5-rand()*4);ctx.stroke();}
   plushTexture=new THREE.CanvasTexture(c);plushTexture.wrapS=plushTexture.wrapT=THREE.RepeatWrapping;plushTexture.repeat.set(2,2);
 }
 const m=surface('#ce4b86',.95,0,.01);m.bumpMap=plushTexture;m.bumpScale=.082;m.sheen=1;m.sheenColor.set('#ef8cb6');m.sheenRoughness=.60;return m;
}
// Small instanced tufts follow the curved jacket rather than painting a flat texture.
function plushVolume(parent,material,pos,scale,rotation=[0,0,0],density=600){
 const g=new THREE.Group();g.position.set(...pos);g.rotation.set(...rotation);parent.add(g);
 ell(g,material,[0,0,0],scale);
 const fibers=new THREE.InstancedMesh(geometry.tuft,surface('#ce4b86',.99,0,0),density);
 fibers.castShadow=false;fibers.receiveShadow=true;
 const dummy=new THREE.Object3D(),dir=new THREE.Vector3(),q=new THREE.Quaternion();
 for(let i=0;i<density;i++){
    const t=(i+.5+.35*Math.sin(i*9.17))/density,y=1-2*t,r=Math.sqrt(Math.max(0,1-y*y)),phi=i*2.39996323+.08*Math.sin(i*31.7),x=r*Math.cos(phi),z=r*Math.sin(phi);
    dir.set(x/scale[0],y/scale[1],z/scale[2]).normalize();
    dummy.position.set(x*scale[0],y*scale[1],z*scale[2]).addScaledVector(dir,.005);
    q.setFromUnitVectors(V(0,0,1),dir);dummy.quaternion.copy(q);
    const v=.94+.06*Math.sin(i*17.41),l=.012+.006*(.5+.5*Math.sin(i*8.13));
    dummy.scale.set(.017*v,.011*v,l);dummy.updateMatrix();fibers.setMatrixAt(i,dummy.matrix);
    fibers.setColorAt(i,new THREE.Color().setRGB(v,v*.98,v*.99));
 }
 fibers.instanceMatrix.needsUpdate=true;if(fibers.instanceColor)fibers.instanceColor.needsUpdate=true;g.add(fibers);
 return g;
}
function cherryPin(parent,x,y,z,scale=1){
 const red=surface('#a8123b',.16,.08,.85),stem=surface('#867244',.43,.25),leaf=surface('#6a8149',.42,.1,.3);
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
 ell(g,red,[-.045,-.06,0],[.058,.063,.053]);ell(g,red,[.055,-.069,.012],[.058,.063,.053]);
 line(g,stem,[[-.046,-.01,.015],[-.02,.07,.007],[.01,.10,.01]],.007);line(g,stem,[[.054,-.01,.025],[.036,.065,.02],[.01,.10,.01]],.007);
 ell(g,leaf,[.032,.096,.009],[.043,.014,.008],[0,0,-.32]);
}
function heartShape(){
 const s=new THREE.Shape();s.moveTo(0,-.108);s.bezierCurveTo(-.058,-.060,-.159,.012,-.146,.071);s.bezierCurveTo(-.133,.145,-.042,.144,0,.073);s.bezierCurveTo(.042,.144,.133,.145,.146,.071);s.bezierCurveTo(.159,.012,.058,-.060,0,-.108);return s;
}
function heartGlasses(root,gold){
 const glass=new THREE.MeshStandardMaterial({color:'#8c154b',roughness:.7,metalness:0,envMapIntensity:.1,transparent:true,opacity:.94});
 for(let side of [-1,1]){
    const x=side*.156,y=2.795,z=.402;
    mesh(root,new THREE.ShapeGeometry(heartShape(),32),glass,[x,y,z],[.90,.81,1],[0,side*.12,side*.11]);
    const pts=heartShape().getPoints(48).map(p=>[x+p.x*.91,y+p.y*.82,z+.007]);line(root,gold,pts,.009);
 }
 line(root,gold,[[-.025,2.83,.41],[0,2.85,.425],[.025,2.83,.41]],.009);
}
function hairStyle(root,look,faceCenter){
 const hair=surface(selected('hair',look),.30,.03,.45);
 const reflected=new THREE.Color(selected('hair',look)).lerp(new THREE.Color('#967185'),.17);
 const shine=surface(reflected,.39,.03,.25), dark=surface(new THREE.Color(selected('hair',look)).multiplyScalar(.67),.35);
 const [x,y,z]=faceCenter;
 // Continuous cap and back volume. Forehead stays visible; the swept part is modelled with many sculpted locks.
 ell(root,hair,[x,y+.09,z-.145],[.465,.49,.30]);
 if(look.hairstyle===1){
   ell(root,hair,[x,y+.53,z-.15],[.30,.29,.26]);
   for(let i=0;i<9;i++){let a=i*Math.PI*2/9;line(root,shine,[[x+.24*Math.cos(a),y+.51,z-.15+.20*Math.sin(a)],[x+.19*Math.cos(a+.7),y+.70,z-.15+.18*Math.sin(a+.7)],[x+.03,y+.79,z-.15]],.013);}
   const band=surface('#dba3c7',.22,.08,.6);ring(root,band,[x,y+.34,z-.13],.22,[Math.PI/2,0,0]);
 } else {
   let bottom=look.hairstyle===2?y-.43:y-1.12;
   ell(root,hair,[x,y-.30,z-.265],[look.hairstyle===2?.48:.56,look.hairstyle===2?.36:.74,.31]);
   for(let side of [-1,1]) for(let i=0;i<9;i++){
     const level=i/8, sx=side*(.28+.06*Math.sin(i*1.9)), depth=z-.18-level*.10;
     const pts=[[x+side*(.18+.16*level),y+.34-.05*level,z+.02],[x+side*(.40+.04*level),y+.06,depth+.20],[x+side*(.48+.015*i),y-.25,depth+.08], [x+side*(.35+.018*i),y-.43,depth+.13],[x+side*(.51+.015*i),bottom+.37+.025*i,depth+.05], [x+side*(.38+.03*Math.sin(i)),bottom+.21+.035*i,depth],[x+sx,bottom+.05+.032*i,depth-.04]];
     line(root,i%4===0?dark:hair,pts,.076-i*.003);
     line(root,shine,pts.map(([a,b,c])=>[a+side*.025,b+.008,c+.055]),.006);
   }
 }
 for(let side of [-1,1]){
   for(let i=0;i<10;i++){
     const t=i/9;
     let p=[[x+side*.03,y+.40,z+.12],[x+side*(.15+.06*t),y+.34-.09*t,z+.24],[x+side*(.32+.065*t),y+.23-.10*t,z+.23],[x+side*.405,y+.05-.085*t,z+.16]];
     line(root,i%3===0?shine:hair,p,.032+(1-t)*.018);
   }
 }
 // Glossy bow on the side for high-extra looks.
 if(look.extra>0 || look.top===0 || look.top===5){
   const ribbon=surface('#e976b2',.19,.10,.8), at=[x-.27,y+.36,z+.23];
   ell(root,ribbon,[at[0]-.105,at[1]+.045,at[2]],[.125,.065,.035],[0,0,.34]);
   ell(root,ribbon,[at[0]+.105,at[1]+.045,at[2]],[.125,.065,.035],[0,0,-.34]);
   ell(root,ribbon,at,[.045,.047,.035]);
   line(root,ribbon,[[at[0],at[1],at[2]],[at[0]-.07,at[1]-.12,at[2]+.02],[at[0]-.1,at[1]-.19,at[2]]],.025);
 }
}
function createDoll(scene,look,shot){
 const root=new THREE.Group(); scene.add(root);
 const skin=surface(selected('skin',look),.51,0,.16), skinWarm=surface(new THREE.Color(selected('skin',look)).lerp(new THREE.Color('#c96f86'),.28),.56);
 const white=surface('#fff4ee',.23,0,.64), black=surface('#201223',.24,0,.35), iris=surface('#9a684b',.23,0,.55), pupil=surface('#201520',.15,0,.75);
 const lipstick=surface(look.nails===3?'#762841':'#bd497a',.22,.02,.8), gold=surface('#ffd18a',.20,.94,.5), silver=surface('#dbdcef',.18,.9,.55), pearl=surface('#fff0dd',.20,.25,.75);
 const topColor=selected('top',look), bottomColor=selected('bottom',look);
 const couture=look.top===5; const top=surface(couture?'#b94380':topColor,.35,.08,.32), trim=surface(new THREE.Color(topColor).lerp(new THREE.Color('#fff3ec'),.34),.22,.10,.66), bottom=surface(bottomColor,.37,.06,.35);
 // Fashion-doll proportions, sculpted head, neck, clothes and long posed legs.
 const head=[0,2.78,.025];
 ell(root,skin,head,[.405,.425,.32]);
 ell(root,skin,[0,2.61,.105],[.295,.22,.245]);
 ell(root,skin,[0,2.42,-.01],[.116,.17,.114]);
 for(let s of [-1,1]){
  ell(root,skin,[s*.407,2.72,.01],[.058,.109,.057]);
  ell(root,skinWarm,[s*.414,2.73,.045],[.026,.064,.018]);
 }
 for(let side of [-1,1]){
   const x=side*.158,y=2.805;
   ell(root,skinWarm,[side*.226,2.718,.274],[.093,.044,.017],[0,0,side*.19]);
   ell(root,white,[x,y,.306],[.127,.070,.037],[0,side*.09,side*.14]);
   ell(root,iris,[x-side*.012,y,.343],[.071,.065,.018]);
   ell(root,pupil,[x-side*.012,y+.008,.359],[.043,.047,.009]);
   ell(root,white,[x-side*.032,y+.031,.368],[.017,.019,.005]);
   ell(root,white,[x+.018,y-.018,.367],[.007,.009,.005]);
   line(root,black,[[x-.129,y+.005,.324],[x-.085,y+.064,.345],[x,y+.086,.343],[x+.092,y+.06,.344],[x+.129,y+.013,.324]],.012);
   line(root,skinWarm,[[x-.106,y-.026,.332],[x,y-.057,.343],[x+.100,y-.028,.335]],.0045);
   for(let j=0;j<4;j++){let k=x+side*(.065+j*.018);line(root,black,[[k,y+.056,.344],[k+side*.016,y+.092+j*.009,.345],[k+side*.04,y+.10+j*.007,.337]],.0055);}
   line(root,black,[[x-.10,y+.154,.275],[x-.03,y+.193,.296],[x+.06,y+.185,.285],[x+.105,y+.153,.255]],.014);
 }
 ell(root,skin,[0,2.744,.335],[.048,.077,.055]);
 ell(root,skin,[0,2.693,.374],[.058,.035,.038]);
 for(let s of [-1,1]) ell(root,skinWarm,[s*.027,2.682,.392],[.012,.007,.009]);
 ell(root,lipstick,[0,2.615,.326],[.10,.026,.045]);
 for(let s of [-1,1])ell(root,lipstick,[s*.043,2.604,.354],[.061,.024,.021],[0,0,s*-.15]);
 ell(root,lipstick,[0,2.581,.333],[.092,.035,.044]);
 line(root,surface('#783147',.38),[[-.087,2.604,.346],[0,2.599,.376],[.087,2.604,.346]],.007);
 line(root,surface('#ffb2d0',.16),[[-.04,2.572,.371],[0,2.568,.377],[.04,2.573,.370]],.006);
 hairStyle(root,look,head);
 // Head rotates slightly as a single pose; model clothes are layered silhouettes.
 const torso=shapeLathe(root,top,[[.17,0],[.205,.08],[.185,.20],[.16,.30],[.22,.42],[.26,.49],[.23,.56],[.17,.61]],[0,1.72,0],[1,.99,.73]);
 ell(root,top,[0,2.18,.035],[.255,.17,.19]);
 ell(root,trim,[0,2.26,.00],[.13,.035,.13]);
 if(look.top===0 || look.top===4 || look.top===1){
   for(let s of [-1,1]){
     line(root,trim,[[s*.17,2.24,.105],[s*.085,2.14,.187],[s*.18,1.99,.14],[s*.105,1.90,.14]],.034);
     line(root,trim,[[s*.20,2.15,-.01],[s*.16,1.88,.11],[s*.19,1.76,.10]],.019);
   }
   for(let i=0;i<3;i++)ell(root,gold,[0,1.85+.095*i,.15],[.018,.018,.012]);
 }
 if(look.top===2 || look.top===3){
   for(let i=0;i<10;i++){let x=(i-4.5)*.032;line(root,trim,[[x,1.76,.14],[x*1.1,1.95,.17],[x*1.25,2.22,.16]],.004);}
 }
 if(couture){
   // Structured satin top under an oversized, long textured faux-fur jacket.
   const fur=plushMaterial(), cuff=surface('#ed90bd',.92,0,0);
   for(let side of [-1,1]){
     plushVolume(root,fur,[side*.285,2.05,-.02],[.225,.29,.225],[0,0,-side*.19]);
     plushVolume(root,fur,[side*.345,1.67,-.025],[.235,.40,.24],[0,0,side*.10]);
     plushVolume(root,fur,[side*.32,1.31,-.07],[.255,.38,.23],[0,0,side*.18]);
     line(root,cuff,[[side*.13,2.25,.17],[side*.21,2.04,.25],[side*.17,1.82,.23]],.067);
     for(const [x,y,z,a] of [[.38,2.05,.20,.82],[.25,1.75,.21,.78],[.42,1.48,.15,.86],[.24,1.14,.13,.76]])cherryPin(root,side*x,y,z,a);
   }
   line(root,gold,[[0,2.18,.212],[0,1.91,.205],[0,1.75,.145]],.007);
 }
 const skirt=look.bottom===3||look.bottom===4;
 if(skirt){
   shapeLathe(root,bottom,[[.23,0],[.29,.04],[.31,.14],[.28,.23],[.2,.32]],[0,1.34,0],[1,1,.78]);
   for(let i=0;i<20;i++){let a=i*Math.PI*2/20;line(root,surface(new THREE.Color(bottomColor).lerp(new THREE.Color('#fff'),.24),.36),[[.27*Math.sin(a),1.39,.22*Math.cos(a)],[.29*Math.sin(a),1.49,.224*Math.cos(a)],[.21*Math.sin(a),1.64,.16*Math.cos(a)]],.008);}
 } else ell(root,bottom,[0,1.59,0],[.24,.22,.17]);
 const hipY=1.58;
 for(let side of [-1,1]){
   const hip=[side*.118,hipY,0], knee=[side*(shot.pose===2?.11:.14),.91,side===1?.015:-.025], ankle=[side*(shot.pose===2?.15:.19),.29,side===1?.10:-.04];
   const pant=skirt?skin:bottom;
   segment(root,pant,hip,knee,.125,.084);ell(root,pant,knee,[.091,.096,.08]);segment(root,pant,knee,ankle,.083,.055);
   if(!skirt){line(root,trim,[[hip[0]+side*.07,1.5,.07],[knee[0]+side*.055,.95,.07],[ankle[0]+side*.025,.29,.06]],.006);}
   const shoe=surface(selected('shoes',look),.19,.04,.8), sole=surface(look.shoes===1?'#e0dfea':'#6b3557',.37,.03,.4);
   if(look.shoes!==3){ell(root,shoe,[ankle[0],.20,ankle[2]+.072],[.105,.15,.19]);
   ell(root,sole,[ankle[0],.075,ankle[2]+.085],[.114,.066,.20]);}
   if(look.shoes===0){segment(root,shoe,[ankle[0],.21,ankle[2]],[ankle[0],.52,ankle[2]],.095,.088);
     for(let i=0;i<3;i++){ring(root,trim,[ankle[0],.28+i*.075,ankle[2]],.093,[Math.PI/2,0,0]);ell(root,gold,[ankle[0]+side*.076,.28+i*.075,ankle[2]+.06],[.025,.026,.015]);}}
   else if(look.shoes===3){
       const boot=surface('#bc4f90',.25,.07,.42),metal=surface('#ffdcf0',.17,.73,.6);
       segment(root,boot,[ankle[0],.22,ankle[2]],[ankle[0],.72,ankle[2]],.108,.114);
       box(root,boot,[ankle[0],.105,ankle[2]+.085],[.23,.16,.35]);
       ell(root,boot,[ankle[0],.198,ankle[2]+.088],[.119,.116,.186]);
       for(let i=0;i<4;i++){const y=.32+i*.09;ring(root,metal,[ankle[0],y,ankle[2]],.111,[Math.PI/2,0,0]);box(root,metal,[ankle[0]+side*.078,y,ankle[2]+.088],[.06,.049,.028]);}
     }
   else for(let i=0;i<3;i++)line(root,trim,[[ankle[0]-.059,.255-i*.019,ankle[2]+.115+i*.029],[ankle[0]+.059,.255-i*.019,ankle[2]+.115+i*.029]],.0075);
 }
 // Bent arms built from posed joints, glossy cuffs and fingers instead of flat limbs.
 for(let side of [-1,1]){
   const shoulder=[side*.245,2.14,0], raised=side===1 && shot.pose===1;
   const elbow=raised?[.40,1.94,.11]:[side*.37,1.79,.06];
   const wrist=raised?[.42,2.43,.31]:shot.pose===2?[side*.25,1.64,.22]:[side*.31,1.41,.17];
   ell(root,top,shoulder,[.13,.15,.14]);
   if(look.top===0)ell(root,top,[side*.315,1.98,.01],[.15,.22,.15],[0,0,side*.24]);
   if(couture){const fur=plushMaterial();const mid=shoulder.map((v,i)=>(v+elbow[i])/2);plushVolume(root,fur,mid,[.18,.24,.17],[0,0,side*.24],320);}
   segment(root,top,shoulder,elbow,.105,.087);ell(root,top,elbow,[.085,.085,.086]);
   segment(root,look.top===3?skin:top,elbow,wrist,.074,.049);
   ell(root,trim,wrist,[.054,.042,.055]);
   const hand=[wrist[0],wrist[1]+(raised?.07:-.076),wrist[2]+.012];
   ell(root,skin,hand,[.048,.084,.034]);
   const nail=surface(selected('nails',look),.19,.05,.95);
   for(let i=0;i<4;i++){const x=hand[0]+(i-1.5)*.018;ell(root,skin,[x,hand[1]-.055,hand[2]+.012],[.012,.049,.015]);ell(root,nail,[x,hand[1]-.081,hand[2]+.024],[.010,.020,.007]);}
   ell(root,skin,[hand[0]-side*.044,hand[1]-.008,hand[2]+.018],[.016,.037,.018],[0,0,-side*.42]);
   if(side===1 && look.phone>0){const ph=surface(selected('phone',look),.20,.32,.8);box(root,ph,[hand[0],hand[1]+.015,hand[2]+.046],[.126,.206,.022],[0,0,-.18]);box(root,black,[hand[0],hand[1]+.015,hand[2]+.060],[.108,.182,.008],[0,0,-.18]);}
   if(side===-1&&look.bag>0){ const bm=surface(selected('bag',look),.24,.21,.66); const by=hand[1]-.23; roundedSquare(root,bm,[hand[0],by,hand[2]+.02],.32,.27,.15);line(root,bm,[[hand[0]-.10,by+.04,hand[2]],[hand[0]-.10,by+.22,hand[2]],[hand[0]+.10,by+.22,hand[2]],[hand[0]+.10,by+.04,hand[2]]],.023);box(root,gold,[hand[0],by+.04,hand[2]+.10],[.075,.04,.02]);for(let n=-2;n<=2;n++)line(root,trim,[[hand[0]+n*.035,by-.084,hand[2]+.073],[hand[0]+n*.035+.033,by+.075,hand[2]+.071]],.004);}
 }
 // Game accessory selections; each uses the same character identity.
 if(look.accessory===6){heartGlasses(root,gold);for(let s of [-1,1])cherryPin(root,s*.411,2.60,.14,.65);}
 else if(look.accessory===1){
   for(let s of [-1,1]){
     const cx=s*.153, y=2.79,z=.399;
     ell(root,surface('#5d2149',.13,.25,.9),[cx,y,z],[.141,.090,.022],[0,0,s*.11]);
     const pts=[];for(let i=0;i<=40;i++){let t=i/40*2*Math.PI;pts.push([cx+.146*Math.cos(t),y+.096*Math.sin(t),z+.012]);}line(root,gold,pts,.010);
   }
   line(root,gold,[[-.031,2.80,.4],[0,2.823,.414],[.031,2.80,.4]],.010);
 } else if(look.accessory===2 || look.extra>=1){
   for(let s of [-1,1])ring(root,gold,[s*.411,2.615,.12],.067);
 }
 if(look.accessory===4||look.extra>=2||couture) {for(let i=0;i<17;i++){let a=(i-8)*Math.PI/17;ell(root,pearl,[.114*Math.sin(a),2.34-.039*Math.cos(a),.090+.045*Math.cos(a)],[.019,.019,.019]);}}
 if(look.accessory===3){ring(root,surface('#e8a1c9',.35,.05,.3),[0,2.34,.02],.12,[Math.PI/2,0,0]);line(root,trim,[[.07,2.30,.1],[.14,2.2,.15],[.22,2.12,.10]],.045);}
 if(look.accessory===5)ring(root,silver,[-.31,1.42,.17],.058,[Math.PI/2,0,0]);
 root.rotation.y=shot.pose===2?-.43:shot.pose===1?.20:-.13;
 return root;
}
function createSet(scene,look){
 const backdrop=surface(['#efd0e4','#c8afd1','#d5c2ec','#dbc4a8','#c0cde1'][look.scene]??'#ead1e5',.70,0,.06);
 const floor=surface(['#b891b5','#c0a3bd','#b9a4d6','#c49e85','#b0b2c3'][look.scene]??'#c2a6bf',.39,.05,.3);
 const ivory=surface('#fff0eb',.56), gold=surface('#e8c39d',.28,.65,.35);
 box(scene,floor,[0,-.07,0],[24,.1,20]);
 box(scene,backdrop,[0,2.2,-2.1],[12,7,.20]);
 const panel=surface(new THREE.Color(backdrop.color).lerp(new THREE.Color('#ffffff'),.23),.46);
 // Art-directed panels, arches and gold accents rather than a flat background.
 for(let k=-2;k<=2;k++){
    box(scene,panel,[k*1.8,2,-1.96],[1.58,3.9,.08]);
    for(let j of [-1,1])box(scene,gold,[k*1.8+j*.78,1.95,-1.88],[.022,3.9,.026]);
    if(look.scene===0||look.scene===2){
      const pts=[];for(let i=0;i<=20;i++){let a=i*Math.PI/20;pts.push([k*1.8+.58*Math.cos(a),2.75+.67*Math.sin(a),-1.83]);}
      line(scene,gold,pts,.017);
      box(scene,ivory,[k*1.8- .58,1.35,-1.83],[.025,2.8,.04]);box(scene,ivory,[k*1.8+.58,1.35,-1.83],[.025,2.8,.04]);
    }
 }
 if(look.scene===1 || look.scene===4){
    for(let i=-6;i<=6;i++){let h=.8+(.45*(Math.sin(i*14)+1));box(scene,surface(i%2?'#8f789a':'#a49cb9',.7),[i*.62,h/2,-1.62],[.58,h,.3]);}
    ell(scene,surface('#ffe3b7',.6),[2.3,3.0,-1.79],[.46,.46,.022]);
 }
 if(look.scene===2 || look.scene===3){
    for(let side of [-1,1]){box(scene,ivory,[side*1.73,.40,-.62],[.55,.79,.5]);ell(scene,gold,[side*1.73,.91,-.60],[.22,.30,.19]);}
 }
 if(look.car>0){
   const car=new THREE.Group();car.position.set(1.55,0,-1.1);car.rotation.y=-.35;scene.add(car);
   const paint=surface(selected('car',look),.16,.46,.95), windows=surface('#54455d',.17,.52,.7), rubber=surface('#211d29',.55), chrome=surface('#d9d6e3',.20,.95,.5);
   ell(car,paint,[0,.37,0],[1.29,.31,.48]);ell(car,windows,[-.17,.57,-.005],[.54,.26,.39]);ell(car,paint,[-.17,.66,0],[.57,.10,.40]);
   for(let x of [-.78,.78])for(let side of [-1,1]){ell(car,rubber,[x,.235,side*.38],[.27,.26,.125]);ell(car,chrome,[x,.235,side*.475],[.17,.17,.04]);}
   for(let side of [-1,1]){ell(car,ivory,[1.12,.39,side*.26],[.12,.065,.17]);ell(car,surface('#ac2956',.22),[-1.11,.40,side*.29],[.085,.08,.125]);}
 }
 // Small decorative set pieces frame the character.
 for(let side of [-1,1]){
   const g=new THREE.Group();g.position.set(side*1.44,0,-.4);scene.add(g);
   shapeLathe(g,gold,[[.15,0],[.18,.07],[.14,.32],[.21,.5],[.18,.56]],[0,0,0],[1,1,1]);
   const flower=surface(side===1?'#e78db3':'#efa9d2',.49);
   for(let i=0;i<7;i++){const a=i*2.4,b=.65+(i%3)*.07,xx=.16*Math.cos(a),zz=.16*Math.sin(a);segment(g,surface('#7c985d',.7),[0,.45,0],[xx,b,zz],.019,.012);for(let j=0;j<5;j++){let z=j*2*Math.PI/5;ell(g,flower,[xx+.056*Math.cos(z),b+.04,zz+.056*Math.sin(z)],[.07,.043,.07]);}ell(g,gold,[xx,b+.07,zz],[.04,.025,.04]);}
 }
}
let renderer,envMap, bundle, failed=false;
function getRenderer(){
 if(renderer)return renderer;
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const pmrem=new THREE.PMREMGenerator(renderer);
 const room=new RoomEnvironment();envMap=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
 renderer.domElement.addEventListener('webglcontextlost',()=>{failed=true;});
 return renderer;
}
function makeScene(look,shot,style){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#f6dce8');scene.environment=envMap;scene.environmentIntensity=.9;
 createSet(scene,look);const doll=createDoll(scene,look,shot);
 const hemi=new THREE.HemisphereLight('#fff5ef','#a5729e',1.2);scene.add(hemi);
 const lightSettings={Editorial:['#fff0df','#e4bbfd',3.2], 'Golden hour':['#ffc592','#f7bdd2',3.5], 'Soft pink':['#ffd4e8','#d8bbff',3.3],Runway:['#ffffff','#c6dbff',4.0],Moody:['#f9b8dc','#9c98ff',2.1]};
 const [keyColor,rimColor,intensity]=lightSettings[style.light]??lightSettings.Editorial;
 const key=new THREE.DirectionalLight(keyColor,intensity);key.position.set(-3.5,5.5,4.5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-3;key.shadow.bias=-.00025;key.shadow.normalBias=.018;key.shadow.radius=4;scene.add(key);
 const fill=new THREE.DirectionalLight('#e8d8ff',1.0);fill.position.set(3,2,5);scene.add(fill);
 const rim=new THREE.DirectionalLight(rimColor,1.9);rim.position.set(2,4,-3);scene.add(rim);
 const cam=new THREE.PerspectiveCamera(39,450/560,.1,45);
 if(shot.frame===2){cam.position.set(.15,2.35,3.2);cam.lookAt(0,2.36,0);}
 else if(shot.frame===1){cam.position.set(.18,2.1,6.5);cam.lookAt(0,1.7,-.1);}
 else {cam.position.set(.16,1.94,5.18);cam.lookAt(0,1.68,.01);}
 return {scene,doll,cam,key:JSON.stringify([look,shot,style.light]),base:doll.rotation.y};
}
function disposeBundle(){
 if(!bundle)return;
 const materials=new Set(),geos=new Set(Object.values(geometry));
 bundle.scene.traverse(o=>{if(o.isLight&&o.shadow)o.shadow.dispose();if(o.isInstancedMesh)o.dispose();if(o.isMesh){if(!geos.has(o.geometry))o.geometry.dispose();materials.add(o.material);}});
 materials.forEach(m=>m.dispose());bundle=null;
}
const filterCSS={ Original:'none',Gloss:'saturate(1.25) contrast(1.07) brightness(1.04)',Dream:'saturate(.88) brightness(1.12) contrast(.90)',Editorial:'contrast(1.18) saturate(.83)',Sunset:'sepia(.21) saturate(1.24) brightness(1.08)',Noir:'grayscale(1) contrast(1.18)',Vintage:'sepia(.38) saturate(.88) contrast(.92)' };
function composite(canvas,source,style){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.save();ctx.clearRect(0,0,w,h);ctx.filter=filterCSS[style.filter]??'none';ctx.drawImage(source,0,0,w,h);ctx.filter='none';
 // Blend a controlled pigment overlay so the effect works even where canvas.filter is unsupported.
 const overlays={Gloss:['#ed83b9',.11],Dream:['#e6cbff',.15],Editorial:['#5780b0',.05],Sunset:['#ef9864',.13],Vintage:['#c99a70',.17]};
 if(overlays[style.filter]){const [hex,a]=overlays[style.filter];ctx.fillStyle=hex;ctx.globalAlpha=a;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;}
 if(style.filter==='Noir' && !('filter' in ctx)){const d=ctx.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){const y=.2126*d.data[i]+.7152*d.data[i+1]+.0722*d.data[i+2];d.data[i]=d.data[i+1]=d.data[i+2]=y;}ctx.putImageData(d,0,0);}
 if(style.effect==='Vignette'||style.effect==='Soft glow'){
  const g=ctx.createRadialGradient(w*.5,h*.43,Math.min(w,h)*.11,w*.5,h*.43,h*.65);
  g.addColorStop(0,style.effect==='Soft glow'?'#fff9ed32':'#0000');g.addColorStop(1,style.effect==='Soft glow'?'#ffb4d647':'#2a10388c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }
 if(style.effect==='Sparkles'||style.effect==='Heart bokeh'){
   for(let i=0;i<24;i++){
     const x=((Math.sin(i*682.1)*4375.49)%1+1)%1*w,y=((Math.sin(i*712.7)*2015.11)%1+1)%1*h;
     if(x>w*.28&&x<w*.72&&y>h*.17&&y<h*.65)continue;
     let r=(.008+((i%5)/550))*w;ctx.fillStyle=i%2?'#fff4efc9':'#ffd7ffb0';ctx.beginPath();
     if(style.effect==='Sparkles'){ctx.moveTo(x,y-r*1.7);ctx.quadraticCurveTo(x+.15*r,y,x+r,y);ctx.quadraticCurveTo(x,y+.15*r,x,y+r*1.7);ctx.quadraticCurveTo(x-.15*r,y,x-r,y);ctx.quadraticCurveTo(x,y-.15*r,x,y-r*1.7);}
     else {ctx.moveTo(x,y+r);ctx.bezierCurveTo(x-3*r,y-r,x-r,y-2*r,x,y-r/2);ctx.bezierCurveTo(x+r,y-2*r,x+3*r,y-r,x,y+r);}
     ctx.fill();
   }
 }
 if(style.effect==='Film grain'){
   ctx.globalAlpha=.16;for(let i=0;i<950;i++){const x=((Math.sin(i*91.5)*3311)%1+1)%1*w,y=((Math.sin(i*57.9)*6679)%1+1)%1*h;ctx.fillStyle=i%2?'#fff':'#30232c';ctx.fillRect(x,y,Math.max(1,w/450),Math.max(1,w/450));}ctx.globalAlpha=1;
 }
 ctx.restore();
}
/** Draw one actual three-dimensional frame into the same capture surface used by Profile, Studio and shared recipe posts. */
export function drawPhoto(canvas,input,time=0,shot=defaultShot,style={}){
 if(!canvas)return false;
 const look={...defaultLook,...input};
 const cleanStyle={filter:'Original',effect:'None',light:'Editorial',...style};
 try {
  if(failed)throw new Error('3D unavailable');
  const r=getRenderer(),key=JSON.stringify([look,shot,cleanStyle.light]);
  if(!bundle||bundle.key!==key){disposeBundle();bundle=makeScene(look,shot,cleanStyle);}
  if(r.domElement.width!==canvas.width||r.domElement.height!==canvas.height){r.setSize(canvas.width,canvas.height,false);}
  bundle.cam.aspect=canvas.width/canvas.height;bundle.cam.updateProjectionMatrix();
  bundle.doll.rotation.y=bundle.base+Math.sin(time*2.25)*.095;
  r.render(bundle.scene,bundle.cam);
  composite(canvas,r.domElement,cleanStyle);
  return true;
 } catch(error) {
  failed=true;
  const tmp=document.createElement('canvas');tmp.width=canvas.width;tmp.height=canvas.height;
  drawFlat(tmp,look,time,shot);composite(canvas,tmp,cleanStyle);
  return false;
 }
}

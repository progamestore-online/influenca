import * as THREE from 'three';

// A single reusable HDR colour/depth buffer. Only still photos request this
// pass, never the live editor or animation. Soften scenery based on real
// camera-space depth, not a blur over the character's face or clothes.
let pipeline;
function setup(){
 const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),samples:0});
 const material=new THREE.ShaderMaterial({
  uniforms:{colorTex:{value:target.texture},depthTex:{value:target.depthTexture},nearClip:{value:.1},farClip:{value:45},focusFar:{value:5},texel:{value:new THREE.Vector2()},blurPixels:{value:10}},
  depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 uvPhoto; void main(){uvPhoto=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
  #include <packing>
  varying vec2 uvPhoto;
  uniform sampler2D colorTex,depthTex;
  uniform float nearClip,farClip,focusFar,blurPixels;
  uniform vec2 texel;
  float distanceAt(vec2 p){return -perspectiveDepthToViewZ(texture2D(depthTex,p).r,nearClip,farClip);}
  void main(){
   vec2 p=uvPhoto;
   vec3 base=texture2D(colorTex,p).rgb;
   float d=distanceAt(p);
   float blur=smoothstep(focusFar,focusFar+1.45,d);
   vec3 sum=base;float weight=1.;
   for(int i=0;i<12;i++){
    float a=float(i)*2.39996323;
    float radius=sqrt((float(i)+.5)/12.)*blurPixels*blur;
    vec2 q=clamp(p+vec2(cos(a),sin(a))*radius*texel,texel*.5,1.-texel*.5);
    // Do not smear foreground character colours onto blurred background.
    float w=smoothstep(focusFar-.12,focusFar+.2,distanceAt(q));
    sum+=texture2D(colorTex,q).rgb*w;weight+=w;
   }
   vec3 c=mix(base,sum/weight,blur*.92);
   // A subtle edge-aware beauty pass smooths harsh shading on the subject
   // without smearing eyes, lip contours, garment edges or jewellery.
   vec3 soft=base;float softWeight=1.;float contact=0.;
   for(int i=0;i<8;i++){
    float a=float(i)*.785398163;
    vec2 q=clamp(p+vec2(cos(a),sin(a))*max(1.5,blurPixels*.32)*texel,texel*.5,1.-texel*.5);
    vec3 sampleColor=texture2D(colorTex,q).rgb;
    float delta=d-distanceAt(q);
    float w=exp(-length(sampleColor-base)*6.)*(1.-smoothstep(.012,.045,abs(delta)));
    contact+=smoothstep(.009,.035,delta)*(1.-smoothstep(.045,.15,delta));
    soft+=sampleColor*w;softWeight+=w;
   }
   c=mix(c,soft/softWeight,(1.-blur)*.28);
   c*=1.-contact*.022*(1.-blur);
   // A restrained editorial grade: warm highlights, rich midtones, gentle
   // optical falloff, without changing the chosen outfit or expressions.
   float lum=dot(c,vec3(.2126,.7152,.0722));
   c=mix(vec3(lum),c,1.045);
   c*=vec3(1.045,1.012,.985);
   c+=vec3(.013,.010,.009)*smoothstep(.35,1.8,lum);
   float edge=smoothstep(.25,.73,length((p-vec2(.5,.52))*vec2(1.,.9)));
   c*=1.-edge*.105;
   gl_FragColor=vec4(max(c,vec3(0.)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 const scene=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;scene.add(quad);
 return {target,material,scene,cam:new THREE.Camera()};
}
export function renderMagazine(renderer,bundle,width,height){
 // Half-float colour attachments are optional; the direct renderer is a
 // safe fallback on older devices and when target allocation fails.
 if(!renderer.extensions.has('EXT_color_buffer_float'))return false;
 const old=renderer.getRenderTarget();
 try{
  pipeline??=setup();
  const {target,material,scene,cam}=pipeline;
  target.samples=Math.min(4,renderer.capabilities.maxSamples||0);
  target.setSize(width,height);
  const camera=bundle.cam;
  camera.updateMatrixWorld(true);
  const CENTER=bundle.doll.getWorldPosition(new THREE.Vector3());
  CENTER.y+=1.65*(bundle.doll.userData.heightRatio||1);
  const depth=-camera.worldToLocal(CENTER).z;
  const u=material.uniforms;
  u.nearClip.value=camera.near;u.farClip.value=camera.far;
  u.focusFar.value=depth+.65*(bundle.doll.userData.heightRatio||1);
  u.texel.value.set(1/width,1/height);u.blurPixels.value=Math.max(3,height*.022);
  renderer.setRenderTarget(target);renderer.render(bundle.scene,camera);
  renderer.setRenderTarget(null);renderer.render(scene,cam);
  return true;
 }catch{return false;}finally{renderer.setRenderTarget(old);}
}

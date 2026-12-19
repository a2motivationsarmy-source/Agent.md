import * as T from './three.module.js';

const N = 513;
const rad = Math.PI / 180;
const clamp = (n,a,b) => Math.max(a,Math.min(n,b));

// Tileable noise octaves for rock grain, plant cover, water and high clouds.
function detailMap() {
  const size=512, buf=new Float32Array(size*size);
  let seed=89471;
  for(let count=4;count<=size;count*=2) {
    const weight = Math.pow(count/4,-.42);
    const grid=Float32Array.from({length:count*count},()=> (seed=seed*16807%2147483647)/2147483647-.5);
    const at=(x,y)=>grid[(x%count)+(y%count)*count];
    for(let j=0;j<size;j++) {
      const y=j*count/size, b=y|0, f=y-b;
      for(let i=0;i<size;i++) {
        const x=i*count/size, a=x|0, t=x-a;
        buf[i+size*j]+=weight*((1-f)*(at(a,b)*(1-t)+at(a+1,b)*t)+f*(at(a,b+1)*(1-t)+at(a+1,b+1)*t));
      }
    }
  }
  const bytes = new Uint8Array(size*size*4);
  for (let i=0;i<buf.length;i++) {
    bytes[i*4] = clamp(125+buf[i]*160,0,255);
    bytes[i*4+1] = clamp(128+(buf[(i+1)%buf.length]-buf[i])*1050,0,255);
    bytes[i*4+2] = clamp(128+(buf[(i+size)%buf.length]-buf[i])*1050,0,255);
    bytes[i*4+3] = (seed=seed*16807%2147483647)%256;
  }
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

const air = `
  uniform vec3 sunlight;
  uniform float evening, span, lake;
  uniform sampler2D pattern;
  varying vec3 pos;
  float noiseAt(vec2 p){ return texture2D(pattern,p).r; }

  vec3 horizon(vec3 dir) {
    float glow=pow(max(dot(dir,sunlight),0.),5.);
    return mix(vec3(.745,.84,.95),vec3(.99,.71,.55),evening)+glow*vec3(.23,.19,.1);
  }
  vec3 sky(vec3 dir) {
    float up=max(dir.y,0.);
    float shine=max(dot(dir,sunlight),0.);
    vec3 zenith=mix(vec3(.055,.298,.57),vec3(.17,.205,.41),evening);
    vec3 skyColor=mix(horizon(dir),zenith,1.-exp(-up*5.2));
    skyColor+=pow(shine,25.)*vec3(.63,.41,.22);
    vec2 plane=dir.xz/(up+.015)*vec2(.123,.074);
    float billow=noiseAt(plane)*.7+noiseAt(plane*3.7)*.23+noiseAt(plane*8.3)*.07;
    float cloud=smoothstep(.43,.74,billow)*smoothstep(.01,.065,up);
    vec3 vapor=mix(vec3(1.,.998,.98),vec3(1.,.79,.67),evening);
    skyColor=mix(skyColor,vapor,cloud*.87);
    return skyColor+pow(shine,625.)*.46+smoothstep(.99978,.99994,shine)*.8;
  }
`;
const landVertex=`
  attribute vec3 illumination;
  attribute float elevation;
  varying vec3 lightData, norm, pos;
  varying float height;
  void main(){
    pos=position;
    height=elevation;
    lightData=illumination;
    norm=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`;
const landFragment=air+`
  uniform float trees, snow, kind, mirrorPass;
  uniform sampler2D reflected;
  uniform vec2 screenSize;
  varying vec3 lightData,norm;
  varying float height;
  // Project the material from three directions to keep steep cliff faces sharp.
  vec4 triplanar(vec3 p,vec3 weights){
    return texture2D(pattern,p.zy)*weights.x
         + texture2D(pattern,p.xz)*weights.y
         + texture2D(pattern,p.xy)*weights.z;
  }
  vec3 water(vec3 dir,vec2 p) {
    vec2 ripple=texture2D(pattern,p*vec2(1.0,3.5)).gb-.5;
    float grain=noiseAt(p*.25);
    vec3 N=normalize(vec3(ripple.x*.12,1.,ripple.y*.09));
    vec3 ray=reflect(dir,N);
    float glare=pow(max(0.,dot(ray,sunlight)),300.);
    float depth=clamp((lake-height)*185.,0.,1.);
    vec3 lagoon=mix(vec3(.135,.625,.63),vec3(.018,.224,.285),depth);
    if(kind==4.) lagoon=mix(vec3(.15,.81,.795),vec3(.013,.206,.425),smoothstep(.014,.048,lake-height+.025*(grain-.5)));
    if(kind==5.) lagoon=vec3(.023,.399,.447);
    float fresnel=pow(clamp(1.+dot(dir,N),0.,1.),3.);
    lagoon*=.83+.29*grain;
    vec3 mirror=sky(ray);
    if(mirrorPass<.5) {
      vec2 screen=gl_FragCoord.xy/screenSize;
      vec4 view=texture2D(reflected,vec2(screen.x,1.-screen.y)+ripple*.029);
      mirror=mix(mirror,view.rgb,view.a);
    }
    return mix(lagoon,mirror,.11+.72*fresnel)+vec3(1.,.8,.58)*glare;
  }
  void main(){
    if(mirrorPass==1. && height<lake)discard;
    vec3 dir=normalize(pos-cameraPosition);
    float dist=distance(cameraPosition,pos)/span;
    float y=pos.y;
    vec3 n=normalize(norm);
    vec3 weights=pow(abs(n),vec3(3.));
    weights/=dot(weights,vec3(1.));
    float broad=triplanar(pos*.2,weights).r;
    vec4 rock=triplanar(pos*.81,weights);
    vec4 fine=triplanar(pos*4.83,weights);
    float variation=(broad-.5)*.49+(rock.r-.5)*.32+(fine.r-.5)*.19;
    float incline=n.y;
    float rough=1.-smoothstep(.65,.99,incline);
    float grit=variation*.18;
    float high=smoothstep(snow-.35,snow+.38,y+variation*1.72-n.z*.19);
    float ice=smoothstep(.64,.78,incline+variation*.75+high*.1+rock.a*.095-.053)*high;
    vec3 dark=vec3(.18,.162,.165), pale=vec3(.61,.527,.46);
    vec3 stone=mix(dark,pale,clamp(.46+variation*1.35,0.,1.));
    float layer=y*47.+broad*2.3+fine.r*.74+pos.x*1.42;
    float fissures=triplanar(pos*vec3(2.2,3.4,2.7),weights).r;
    stone*=.58+.63*fissures+.32*(rock.g-.5);
    float chips=triplanar(pos*13.,weights).r;
    stone*=.7+.6*chips;
    if(kind==1.) stone*=.89+.11*sin(layer*2.2+fissures*8.);
    vec3 grass=mix(vec3(.16,.25,.097),vec3(.54,.55,.22),.5+variation);
    vec3 pine=mix(vec3(.049,.143,.103),vec3(.19,.34,.165),broad+variation);
    float vegLimit=trees-y+variation*.54;
    float green=smoothstep(.53,.92,incline+variation*.3)*smoothstep(-.6,-.12,vegLimit);
    float forest=smoothstep(-.19,.12,vegLimit)*smoothstep(.62,.89,incline+grit);
    if(kind==1.) {
      // sedimentary strata
      float seam=.55+.3*sin(y*55.+variation*2.)+.15*sin(y*154.+variation*3.);
      stone=mix(vec3(.48,.216,.147),vec3(.86,.52,.32),seam);
      stone=mix(stone,vec3(.87,.71,.53),smoothstep(.23,.29,abs(fract(y*3.26+.01*pos.z+grit)-.5))*.55);
      stone*=.94+variation+fissures*.15;
      grass=vec3(.425,.397,.225)+grit;
      green=smoothstep(.88,.99,incline+grit)*smoothstep(1.3,2.4,y+variation);
      if(y<.747)stone=vec3(.19,.36,.314);
    }
    if(kind==2.) {
      grass=mix(vec3(.36,.29,.19),vec3(.21,.32,.12),broad);
      stone*=vec3(.82,.81,.88);
      ice=smoothstep(snow-.36,snow+.61,y+1.26*variation-n.z*.26)*smoothstep(.59,.94,incline+grit);
    }
    if(kind==3.) {
      grass=mix(vec3(.595,.464,.252),vec3(.296,.326,.17),broad+grit);
      stone*=vec3(1.28,1.06,.85);
    }
    if(kind==4.) {
      stone=vec3(.21,.35,.138)+grit;
      pine=mix(vec3(.061,.225,.14),vec3(.32,.58,.126),broad+variation);
      forest=1.;
    }
    if(kind==5.) {
      pine=mix(vec3(.21,.33,.095),vec3(.61,.55,.231),broad+variation);
      stone*=vec3(1.44,1.28,1.09);
    }
    vec3 mat=mix(mix(stone,grass,green),pine,forest);
    if(kind==4.) mat=mix(vec3(.98,.915,.727),mat,smoothstep(.005,.018,height+grit*.02));
    vec3 frost=vec3(.87,.913,.983)+grit+(chips-.5)*.13;
    mat=mix(mat,frost,ice);
    float micro=mix(.37,.92,max(rough,forest))*(1.-.79*ice);
    n=normalize(n+vec3(rock.g-.5,(fine.a-.5)*.53,rock.b-.5)*micro+vec3(fine.g-.5,0.,fine.b-.5)*.38);
    mat*=1.+(.5-fine.a)*(.21+.38*forest)+grit+(.5-rock.a)*.27;
    float ao=lightData.r;
    float shadow=mix(lightData.g,lightData.b,evening);
    float light=max(dot(n,sunlight),0.)*shadow;
    vec3 sunTint=mix(vec3(1.,.946,.831),vec3(1.52,.87,.446),evening);
    vec3 ambient=mix(vec3(.31,.415,.62),vec3(.265,.263,.45),evening);
    vec3 color=mat*(ambient*(ao*.74+.24)+sunTint*pow(light,.93)*.87);
    if(height<lake && (kind!=5. || length(pos.xz)<1.65)) color=water(dir,pos.xz);
    float mist=1.-exp(-dist*(.29+evening*.15)*(.76+.42*clamp(1.-pos.y/span,0.,1.)));
    if(kind==3.) mist+=smoothstep(.38,1.,length(pos.xz)/span)*.62;
    float edge=smoothstep(.78,.998,length(pos.xz)/span);
    if(kind==4.) edge=0.;
    color=1.08*(color-.18)+.16;
    color=mix(color,vec3(.92,.96,.99)+.065*color,smoothstep(.82,1.35,color.r)*.68);
    vec3 fog=mix(horizon(dir)*vec3(.63,.78,.964),sky(dir),edge);
    color=mix(color,fog,clamp(mix(mist,1.,edge),0.,1.));
    if(kind==4.) color=mix(color,sky(dir),smoothstep(1.02,6.,length(pos.xz)/span));
    gl_FragColor=vec4(color,1.);
  }
`;

export async function terrain(site) {
  const response=await fetch(new URL(site.id+'.dem',import.meta.url));
  if (!response.ok) throw Error('DEM '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length!==N*N*4) throw Error('DEM size');
  const {radius,sun}=site;
  const elevation=new Float32Array(N*N);
  const points=new Float32Array(N*N*3);
  const lights=new Float32Array(N*N*3);
  const normals=new Float32Array(N*N*3);
  const spacing=radius*2/(N-1);
  const lake=site.water??-10;
  for(let i=0;i<N*N;++i){
    const x=i%N, z=(i/N)|0;
    const h=((bytes[i*4]+256*bytes[i*4+1])*.25-2000)*.001;
    elevation[i]=h;
    points[3*i]=(x-256)*spacing;
    points[3*i+1]=site.id==='quito' && Math.hypot(x-256,z-256)*spacing>1.65?h:Math.max(lake,h);
    points[3*i+2]=(z-256)*spacing;
    lights[3*i]=bytes[i*4+2]/255;
    lights[3*i+1]=(bytes[i*4+3]&15)/15;
    lights[3*i+2]=(bytes[i*4+3]>>4)/15;
  }
  const height=(i,j)=>points[3*(clamp(j,0,512)*N+clamp(i,0,512))+1];
  for(let i=0;i<N*N;i++){
    const x=i%N, z=(i/N)|0;
    const nx=height(x-1,z)-height(x+1,z), nz=height(x,z-1)-height(x,z+1);
    const l=Math.hypot(nx,spacing*2,nz);
    normals[3*i]=nx/l;
    normals[3*i+1]=spacing*2/l;
    normals[3*i+2]=nz/l;
  }
  const geometry=new T.BufferGeometry();
  for (const [name,data,size] of [['position',points,3],['normal',normals,3],['elevation',elevation,1],['illumination',lights,3]]) {
    geometry.setAttribute(name,new T.BufferAttribute(data,size));
  }
  const indices=[1,4].map(step=>{
    const array=new Uint32Array(6*512*512/step/step);
    let k=0;
    for(let z=0;z<512;z+=step) for(let x=0;x<512;x+=step){
      const a=x+z*N, b=a+step, c=a+step*N, d=c+step;
      array[k++]=a;array[k++]=c;array[k++]=b;
      array[k++]=c;array[k++]=d;array[k++]=b;
    }
    return new T.BufferAttribute(array,1);
  });
  geometry.setIndex(indices[0]);
  const scene=new T.Scene();
  const reflection=site.water && site.id!=='bora' ? new T.WebGLRenderTarget(440,260) : null;
  const mirrorCamera=new T.PerspectiveCamera();
  const camera=new T.PerspectiveCamera(45,1,.012,radius*24);
  const pattern=detailMap();
  const kind=({canyon:1,fuji:2,kili:3,bora:4,quito:5})[site.id]||0;
  const uniforms={
    mirrorPass:{value:2}, reflected:{value:null}, screenSize:{value:new T.Vector2()},
    sunlight:{value:new T.Vector3()}, evening:{value:0}, span:{value:radius},
    pattern:{value:pattern}, kind:{value:kind}, snow:{value:site.snow??50},
    trees:{value:site.trees??-10},lake:{value:lake}
  };
  const land=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader:landVertex,fragmentShader:landFragment,uniforms}));
  const sky=new T.Mesh(new T.SphereGeometry(radius*12,32,16),new T.ShaderMaterial({
    side:T.BackSide,uniforms,
    vertexShader:'varying vec3 pos; void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:air+' void main(){gl_FragColor=vec4(sky(normalize(pos-cameraPosition)),1.);}'
  }));
  scene.add(land,sky);
  // Continue deep water past the surveyed window, without a visible square edge.
  if(kind===4){
    for(let j=0;j<N*N;j++) {
      const x=points[j*3], z=points[j*3+2];
      const k=Math.max(Math.abs(x),Math.abs(z))/radius;
      const stretch=Math.max(0,(k-.89)/.11)**3*6;
      points[3*j]*=1+stretch;
      points[3*j+2]*=1+stretch;
    }
  }
  const target=new T.Vector3(0,site.aim,0);
  function update(aspect, bearing, tilt, range, evening, fast=false) {
    const angle=(evening?11:39)*rad;
    uniforms.sunlight.value.set(Math.sin(sun*rad)*Math.cos(angle),Math.sin(angle),-Math.cos(sun*rad)*Math.cos(angle));
    uniforms.evening.value=+evening;
    geometry.setIndex(indices[+fast]);
    camera.aspect=aspect;
    camera.fov=aspect<1?60:45;
    const dist=range*Math.cos(tilt*rad);
    const x=dist*Math.sin(bearing*rad), z=-dist*Math.cos(bearing*rad);
    let alt=site.aim+range*Math.sin(tilt*rad);
    // Keep the line of sight above ridges between the target and camera.
    for(let j=17;j<=24;j++) {
      const f=j/24;
      const ground=height(Math.round(x*f/spacing)+256,Math.round(z*f/spacing)+256);
      alt=Math.max(alt,site.aim+(ground-site.aim+.018)*(1/f)+.02*radius*f);
    }
    camera.position.set(x,alt,z);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  function draw(renderer,fast) {
    uniforms.mirrorPass.value=2;
    uniforms.reflected.value=null;
    if(reflection && !fast && camera.position.y>lake) {
      mirrorCamera.copy(camera);
      mirrorCamera.position.y=2*lake-camera.position.y;
      mirrorCamera.lookAt(0,2*lake-target.y,0);
      sky.visible=false;
      uniforms.mirrorPass.value=1;
      geometry.setIndex(indices[1]);
      renderer.setRenderTarget(reflection);
      renderer.render(scene,mirrorCamera);
      renderer.setRenderTarget(null);
      geometry.setIndex(indices[0]);
      sky.visible=true;
      uniforms.mirrorPass.value=0;
      uniforms.reflected.value=reflection.texture;
      renderer.getDrawingBufferSize(uniforms.screenSize.value);
    }
    renderer.render(scene,camera);
  }
  return {scene,camera,update,draw,dispose(){
    reflection?.dispose();
    for(const index of indices){geometry.setIndex(index);geometry.dispose();}
    sky.geometry.dispose();sky.material.dispose();land.material.dispose();pattern.dispose();
  }};
}

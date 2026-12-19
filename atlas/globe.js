import * as T from './three.module.js';
const rad = Math.PI / 180;
const D = 5; // Camera distance in Earth radii, also used for DOM markers.

export async function globe() {
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const loader=new T.TextureLoader();
  const tex = name => loader.loadAsync(new URL(name,import.meta.url).href);
  const [earth,clouds] = await Promise.all([tex('earth.jpg'),tex('clouds.png')]);
  earth.wrapS=clouds.wrapS=T.RepeatWrapping;
  earth.anisotropy=clouds.anisotropy=4;
  const uniforms={
    earth:{value:earth},clouds:{value:clouds},
    center:{value:new T.Vector2()},scale:{value:new T.Vector2()},distanceToEarth:{value:D}
  };
  // Intersect view rays with a unit sphere. The same spherical projection
  // below anchors labels to the surface, including at the visible horizon.
  const surface=new T.ShaderMaterial({
    uniforms,transparent:true,
    vertexShader:`
      varying vec2 screen;
      void main(){
        screen=position.xy;
        gl_Position=vec4(screen,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 screen;
      uniform sampler2D earth,clouds;
      uniform float distanceToEarth;
      uniform vec2 center,scale;
      const float PI=3.14159265359;
      vec4 spherical(sampler2D map,vec2 uv){
        #if __VERSION__ >= 300
          // Longitude wraps by one turn. Ignore that jump when choosing the mip level.
          vec2 dx=dFdx(uv),dy=dFdy(uv);
          dx.x-=floor(dx.x+.5);
          dy.x-=floor(dy.x+.5);
          return textureGrad(map,uv,dx,dy);
        #else
          return texture2D(map,uv);
        #endif
      }
      void main(){
        vec2 p=screen*scale;
        float r=length(p);
        vec3 light=normalize(vec3(-.6,.63,.57));
        float glow=clamp(.63+dot(p,light.xy)*.49,0.,1.);
        if(r>1.){
          float air=exp(-22.*(r-1.))*.31+exp(-112.*(r-1.))*.66;
          gl_FragColor=vec4(.22,.59,1.,air*glow);
          return;
        }
        float d=distanceToEarth;
        vec3 ray=normalize(vec3(p,-sqrt(d*d-1.)));
        float b=-ray.z*d;
        vec3 normal=vec3(0.,0.,d)+ray*(b-sqrt(max(0.,b*b-d*d+1.)));
        float sinLat=sin(center.y),cosLat=cos(center.y);
        vec2 yz=vec2(cosLat*normal.y+sinLat*normal.z,cosLat*normal.z-sinLat*normal.y);
        float lat=asin(clamp(yz.x,-1.,1.));
        float lon=atan(normal.x,yz.y)+center.x;
        vec2 uv=vec2(lon/(2.*PI),lat/PI)+.5;
        vec3 albedo=spherical(earth,uv).rgb;
        float sea=smoothstep(.012,.105,albedo.b-albedo.r);
        float cloud=spherical(clouds,uv).a;
        float shadow=spherical(clouds,uv+vec2(-.0018,.003)).a;
        float sun=dot(normal,light);
        float lightness=smoothstep(-.44,.63,sun);
        float fresnel=pow(1.-max(0.,dot(normal,-ray)),2.);
        float sparkle=pow(max(0.,dot(reflect(ray,normal),light)),41.);
        vec3 ocean=albedo*vec3(.34,1.13,1.12)+vec3(.011,.043,.093);
        vec3 land=albedo*vec3(1.04,1.22,1.09);
        vec3 color=mix(land,ocean,sea);
        color*=(1.-shadow*.39);
        color+=vec3(.42,.47,.52)*sparkle*sea;
        color=mix(color,vec3(1.),cloud*.78);
        color*=mix(vec3(.066,.115,.235),vec3(1.06,1.04,1.),lightness);
        color+=vec3(.05,.16,.33)*pow(1.-normal.z,2.)*glow;
        color=mix(color,vec3(.27,.69,1.13),fresnel*(.22+.71*glow));
        color+=vec3(.77,.93,1.)*pow(fresnel,6.)*glow;
        gl_FragColor=vec4(color,1.);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),surface);
  quad.frustumCulled=false;
  scene.add(quad);
  const center=uniforms.center.value;
  return {
    draw(renderer,w,h,radius,lon,lat) {
      center.set(lon*rad,lat*rad);
      uniforms.scale.value.set(w/(2*radius),h/(2*radius));
      renderer.render(scene,camera);
    },
    project(site){
      const dlon=site.lon*rad-center.x, cos=Math.cos(site.lat*rad);
      const x=Math.sin(dlon)*cos, y=Math.sin(site.lat*rad), z=Math.cos(dlon)*cos;
      const projectedY=Math.cos(center.y)*y-Math.sin(center.y)*z;
      const depth=Math.sin(center.y)*y+Math.cos(center.y)*z;
      const f=Math.sqrt(D*D-1)/(D-depth);
      return {x:x*f,y:-projectedY*f,visible:depth>1/D+.008};
    }
  };
}

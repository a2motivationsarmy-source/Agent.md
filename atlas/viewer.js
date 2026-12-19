import * as T from './three.module.js';
import { globe } from './globe.js';
import { terrain } from './terrain.js';
import { places } from './places.js';

const $ = id => document.getElementById(id);
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const surface = $('surface');
const canvas = $('render');
const initial = {lon:53,lat:26,zoom:1};
const map = {...initial};
const pointers = new Map();
let earth, renderer, model, destination, selected, view, evening;
let frame, settleTimer, flight, lastOrbit, orbiting = false, staticMap = false;
let generation = 0, dragged = false, start;
const pin = site => $('pin-'+site.id);

function showFallback() {
  canvas.hidden = true;
  $('fallback').hidden = false;
  $('fallback').style.backgroundImage = destination ? 'url(atlas/'+destination.id+'.webp)' : '';
  $('camera-tools').hidden = true;
  for (const id of ['day','dusk','orbit','photo']) $(id).disabled = true;
  if(staticMap) {
    document.querySelector('.hint').textContent = '平面地图 · 点选标记探索风景';
    document.querySelector('#enter span').textContent = '查看地形预览';
  }
  surface.setAttribute('aria-label',destination ? '地形预览' : '平面世界地图');
  $('loading').textContent = '无法启用 3D，正在显示预渲染风景';
  $('loading').hidden = !destination;
  positionPins(surface.clientWidth,surface.clientHeight,0);
}

function positionPins(w,h,radius) {
  if(destination) return;
  const used = [];
  const flatWidth = Math.min(w,h*2);
  for(const site of [selected,...places.filter(p=>p!==selected)]) {
    const button = pin(site);
    const p = radius ? earth.project(site) : {x:site.lon/180,y:-site.lat/180,visible:true};
    const x = w/2+p.x*(radius||flatWidth/2);
    const y = h/2+p.y*(radius||flatWidth/2);
    button.hidden = !p.visible || x<4 || y<4 || x>w-4 || y>h-4;
    if(button.hidden) continue;
    button.style.transform = 'translate('+Math.round(x-18)+'px,'+Math.round(y-18)+'px)';
    const label = button.lastElementChild;
    const mobile = innerWidth<=780;
    const half = (site.name.length*(mobile?12:15)+26)/2;
    const left = clamp(x,half+2,w-half-2);
    const height = mobile?39:52;
    label.style.marginLeft = Math.round(left-x)+'px';
    // Leave the pin in northern Europe accessible on the small flat map.
    label.classList.toggle('below',!radius && site.id==='horn');
    label.hidden = y<height || used.some(box=>Math.abs(left-box.x)<half+box.half && Math.abs(y-box.y)<height);
    if(!label.hidden) used.push({x:left,y,half});
  }
}

function draw(fast = false) {
  const w = surface.clientWidth, h = surface.clientHeight;
  if(!w || !h) return;
  if(staticMap || !renderer || !earth || (destination && !model)) {
    if(!destination && staticMap) positionPins(w,h,0);
    return;
  }
  const maxPixels = destination ? 1750000 : 2050000;
  const scale = fast ? Math.min(1,(destination?640:970)/Math.max(w,h))
    : Math.min(devicePixelRatio,1.65,Math.sqrt(maxPixels/(w*h)));
  const width = Math.round(w*scale), height = Math.round(h*scale);
  if(canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
  if(destination) {
    model.update(w/h,...view,evening,fast);
    model.draw(renderer,fast);
  } else {
    const radius = Math.min(h*.455,w*.406)*map.zoom;
    earth.draw(renderer,w,h,radius,map.lon,map.lat);
    positionPins(w,h,radius);
  }
}

// Rebuild the full mesh image only when the user pauses. An idle map uses no render loop.
function paint(now) {
  frame = 0;
  if(flight) {
    const t = clamp((now-flight.start)/680,0,1);
    const k = t*t*(3-2*t);
    for(const key of Object.keys(map)) map[key] = flight.from[key]+k*(flight.to[key]-flight.from[key]);
    if(t===1) flight = null;
  }
  if(orbiting) {
    view[0] += Math.min(100,now-lastOrbit)*.010;
    lastOrbit = now;
  }
  draw(true);
  if(flight || orbiting) queue();
  else settleTimer = setTimeout(()=>draw(),155);
}
function queue() {
  clearTimeout(settleTimer);
  if(!frame) frame = requestAnimationFrame(paint);
}
function stop(keepFrame = false) {
  flight = null;
  if(orbiting) {
    orbiting = false;
    $('orbit').setAttribute('aria-pressed','false');
    document.querySelector('#orbit span').textContent = '环绕';
  }
  clearTimeout(settleTimer);
  if(!keepFrame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}
function flyTo(target) {
  stop();
  if(!earth || staticMap || motion.matches) {
    Object.assign(map,target);
    draw();
    return;
  }
  const lon = target.lon + 360*Math.round((map.lon-target.lon)/360);
  flight = {start:performance.now(),from:{...map},to:{...target,lon}};
  queue();
}

export function selectSite(site, fly = true) {
  selected = site;
  for(const p of places) pin(p).setAttribute('aria-pressed',p===site);
  if(fly) flyTo({lon:site.lon,lat:clamp(site.lat,-70,70),zoom:1});
  else draw();
}

function setLighting(dusk) {
  evening = dusk;
  $('day').setAttribute('aria-pressed',!evening);
  $('dusk').setAttribute('aria-pressed',evening);
}

export async function visit(site) {
  const request = ++generation;
  if(flight) Object.assign(map,flight.to);
  stop();
  pointers.clear();
  model?.dispose();
  model = null;
  destination = site;
  view = [...site.view];
  setLighting(!!site.eve);
  surface.setAttribute('aria-label','三维地形。拖动环绕或俯仰，滚轮或双指缩放。');
  canvas.hidden = true;
  $('loading').textContent = '正在构建'+site.name+'的地形…';
  $('loading').hidden = false;
  for (const id of ['day','dusk','orbit','photo']) $(id).disabled = true;
  if(staticMap) return showFallback();
  try {
    const mesh = await terrain(site);
    if(request!==generation || staticMap) return mesh.dispose();
    model = mesh;
    draw();
    canvas.hidden = false;
    $('loading').hidden = true;
    for (const id of ['day','dusk','orbit','photo']) $(id).disabled = false;
  } catch(error) {
    console.warn(error);
    if(request===generation) showFallback();
  }
}

export function leave() {
  generation++;
  stop();
  pointers.clear();
  model?.dispose();
  model = destination = null;
  if(staticMap) return showFallback();
  $('fallback').hidden = $('loading').hidden = true;
  $('camera-tools').hidden = canvas.hidden = false;
  surface.setAttribute('aria-label','三维地球。拖动旋转，滚轮或双指缩放。');
  document.querySelector('#enter span').textContent = '进入 3D 地形';
  draw();
}

function move(dx,dy) {
  if(destination) {
    view[0] -= dx*170/surface.clientWidth;
    view[1] = clamp(view[1]+dy*106/surface.clientHeight,-4,85);
  } else {
    const radius = Math.min(surface.clientWidth*.406,surface.clientHeight*.455)*map.zoom;
    map.lon -= dx*51/radius;
    map.lat = clamp(map.lat+dy*51/radius,-85,85);
  }
}
function zoom(factor) {
  stop(true);
  if(destination) {
    const range = destination.view[2];
    view[2] = clamp(view[2]/factor,range*.45,Math.min(range*2.3,destination.radius*1.17));
  } else map.zoom = clamp(map.zoom*factor,.63,3.7);
  queue();
}
function enabled() {
  return !staticMap && !!earth && (!destination || !!model);
}
function separation() {
  const [a,b] = pointers.values();
  return Math.max(8,Math.hypot(a.x-b.x,a.y-b.y));
}
surface.addEventListener('pointerdown',event=>{
  if(!enabled() || event.button!==0) return;
  if(!pointers.size) {
    dragged = false;
    start = {x:event.clientX,y:event.clientY};
  }
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  event.target.setPointerCapture(event.pointerId);
});
surface.addEventListener('pointermove',event=>{
  if(!pointers.has(event.pointerId)) return;
  const previous = pointers.get(event.pointerId);
  const x = event.clientX, y = event.clientY;
  if(!dragged && pointers.size===1 && Math.hypot(x-start.x,y-start.y)<4) return;
  dragged = true;
  const before = pointers.size===2 && separation();
  pointers.set(event.pointerId,{x,y});
  if(before) return zoom(separation()/before);
  if(pointers.size===1) {
    stop(true);
    move(x-previous.x,y-previous.y);
    queue();
  }
});
for(const name of ['pointerup','pointercancel','lostpointercapture']) {
  surface.addEventListener(name,event=>pointers.delete(event.pointerId));
}
surface.addEventListener('click',event=>{
  if(dragged && event.detail) event.stopPropagation();
},true);
surface.addEventListener('wheel',event=>{
  if(!enabled()) return;
  event.preventDefault();
  zoom(Math.exp(-clamp(event.deltaY*(event.deltaMode?16:1),-180,180)*.0017));
},{passive:false});
surface.addEventListener('keydown',event=>{
  if(!enabled()) return;
  const delta = {ArrowLeft:[-42,0],ArrowRight:[42,0],ArrowUp:[0,-32],ArrowDown:[0,32]}[event.key];
  if(delta) { stop(true); move(...delta); queue(); }
  else if(event.key==='+' || event.key==='=') zoom(1.25);
  else if(event.key==='-') zoom(.8);
  else return;
  event.preventDefault();
});
$('closer').onclick = ()=>zoom(1.25);
$('farther').onclick = ()=>zoom(.8);
$('reset').onclick = ()=>{
  if(!destination) return flyTo(initial);
  stop();
  view = [...destination.view];
  draw();
};
$('day').onclick = ()=>{ setLighting(false); draw(orbiting); };
$('dusk').onclick = ()=>{ setLighting(true); draw(orbiting); };
$('orbit').onclick = ()=>{
  if(orbiting) { stop(); draw(); return; }
  lastOrbit = performance.now();
  orbiting = true;
  $('orbit').setAttribute('aria-pressed','true');
  document.querySelector('#orbit span').textContent = '暂停';
  queue();
};

export function snapshot() {
  stop();
  draw();
  return canvas;
}

export async function initialize() {
  try {
    renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.debug.onShaderError = () => { throw Error('WebGL shader unsupported'); };
    canvas.addEventListener('webglcontextlost',()=>{
      stop();
      staticMap = true;
      showFallback();
    });
    earth = await globe();
    draw();
    $('loading').hidden = true;
  } catch(error) {
    console.warn(error);
    staticMap = true;
    showFallback();
  }
  new ResizeObserver(()=>draw()).observe(surface);
}

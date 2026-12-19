import { places } from './places.js';
import { initialize, selectSite, visit, leave, snapshot } from './viewer.js';

const $ = id => document.getElementById(id);
const icons = {
  passport:'M5 3h13q2 0 2 2v16H5q-2 0-2-2V5q0-2 2-2zM5 18h15M8 10h8m-4-4c-2 2-2 6 0 8 2-2 2-6 0-8m-4 4a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  info:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M12 11v6m0-10v.1',
  left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v5m0 12v5M1 12h5m12 0h5M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  drag:'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m4 4 3 3 3-3m4-4 3-3-3-3',
  check:'M4 12l5 5L20 6',close:'M5 5l14 14M5 19 19 5',
  pin:'M12 22S4 15 4 10a8 8 0 0 1 16 0c0 5-8 12-8 12zM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  mountain:'M1 20 10 4l9 16H1m12-11 3-4 7 15h-4M6 11l3 2 2-2 4 2',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-4-4 4 4-4 4',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M1 12h2m18 0h2M12 1v2m0 18v2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  dusk:'M2 16h20M5 20h14M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2 2m14 0 2-2',
  orbit:'M4 8C-4 18 21 21 22 12c0-4-5-6-10-6m3-3-3 3 3 3M8 12a4 8 0 0 0 8 0',
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  stamp:'M3 21h18M3 18v-2q0-3 4-3h2c3-4-4-11 3-11s0 7 3 11h2q4 0 4 3v2z',
  waves:'M2 7q3-3 6 0t6 0 7 0M2 12q3-3 6 0t6 0 7 0M2 17q3-3 6 0t6 0 7 0'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));

let current = places[0], visiting = false, ready = false, toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(()=>$('toast').hidden = true,3000);
}
function stars() {
  const canvas = $('stars');
  const ratio = Math.min(devicePixelRatio,2);
  canvas.width = innerWidth*ratio;
  canvas.height = innerHeight*ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  let seed = 132;
  const random = ()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<innerWidth*innerHeight/920;i++) {
    const x = random()*innerWidth, y = random()*innerHeight, r = .26+random()**4*1.08;
    ctx.globalAlpha = .23+random()*.61;
    ctx.fillStyle = i%4 ? '#ddebff' : '#8eb8f5';
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
    if(i%54===0) {
      const halo = ctx.createRadialGradient(x,y,0,x,y,7);
      halo.addColorStop(0,'#9bc8ff80');
      halo.addColorStop(1,'#6aaaff00');
      ctx.fillStyle = halo;
      ctx.fillRect(x-7,y-7,14,14);
    }
  }
}
stars();
window.addEventListener('resize',stars);

const stampKey = p => 'cat-atlas:stamp:'+p.id;
function date() {
  const now = new Date();
  return [now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}
function stampDate(site) {
  try { return localStorage.getItem(stampKey(site)); }
  catch { return null; }
}
function updatePassport() {
  const count = places.filter(stampDate).length;
  $('count').textContent = count+' / '+places.length;
  $('summary').textContent = count===places.length ? '九站足迹已集齐！点选印章，再次造访。' : '已收集 '+count+' 枚印章。点选一站，在地球上定位。';
  for(const p of places) {
    const when = stampDate(p);
    const stamp = $('stamp-'+p.id);
    stamp.classList.toggle('stamped',!!when);
    stamp.lastElementChild.textContent = when || '待探索';
    $('tile-'+p.id).lastElementChild.hidden = !when;
  }
  const collected = !!stampDate(current);
  $('visited').hidden = !collected;
  $('stamp').disabled = collected;
  document.querySelector('#stamp span').textContent = collected?'已盖章':'收集印章';
}

function coordinates(p) {
  return Math.abs(p.lat).toFixed(4)+'°'+(p.lat<0?'S':'N')+'  '+Math.abs(p.lon).toFixed(4)+'°'+(p.lon<0?'W':'E');
}
const rail = $('cards');
const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
function choose(p,fly = true) {
  current = p;
  selectSite(p,fly);
  for(const item of places) $('tile-'+item.id).setAttribute('aria-pressed',p===item);
  $('cover').src = 'atlas/'+p.id+'.webp';
  $('cover').alt = p.name+'地形渲染图';
  for(const [id,value] of Object.entries({tag:p.type,area:p.area,name:p.name,english:p.en,story:p.story,coords:coordinates(p)})) {
    $(id).textContent = value;
  }
  updatePassport();
  const tile = $('tile-'+p.id);
  const x = tile.offsetLeft-rail.offsetLeft;
  if(x<rail.scrollLeft || x+tile.offsetWidth>rail.scrollLeft+rail.clientWidth)
    rail.scrollTo({left:x-(rail.clientWidth-tile.offsetWidth)/2,behavior});
}
function enter() {
  if(!ready || visiting) return;
  history.pushState({fromMap:true},'','#'+current.id);
  openLandscape();
}
function openLandscape() {
  visiting = true;
  $('toast').hidden = true;
  $('title').textContent = current.name;
  $('geo').textContent = coordinates(current);
  $('source').textContent = current.area+'　·　真实高程建模，地表与光照为模拟效果';
  document.title = current.name+' · 世界地图';
  document.body.classList.add('visiting');
  $('in-place').hidden = false;
  window.scrollTo(0,0);
  $('surface').focus({preventScroll:true});
  visit(current);
}
function route() {
  const p = places.find(item=>'#'+item.id===location.hash);
  if(p) {
    choose(p);
    openLandscape();
  } else if(visiting) {
    visiting = false;
    $('toast').hidden = $('in-place').hidden = true;
    document.body.classList.remove('visiting');
    document.title = '世界地图 · 橘猫冒险';
    leave();
    $('enter').focus({preventScroll:true});
  }
}
function goBack() {
  if(history.state?.fromMap) history.back();
  else {
    history.replaceState(null,'',location.pathname+location.search);
    route();
  }
}

function addButton(parent,id,content,action) {
  const button = document.createElement('button');
  button.id = id;
  button.innerHTML = content;
  button.onclick = action;
  $(parent).append(button);
  return button;
}
for(const p of places) {
  const pin = addButton('pins','pin-'+p.id,'<span class="point"></span><span class="label">'+p.name+'</span>',()=>{
    if(current===p) enter();
    else choose(p);
  });
  pin.className = 'pin';
  pin.setAttribute('aria-label',p.name);
  pin.hidden = true;
  addButton('cards','tile-'+p.id,'<img alt="" src="atlas/'+p.id+'.webp"><span>'+p.name+'</span><i hidden class="badge">'+icon('check')+'</i>',()=>choose(p)).className = 'tile';
  addButton('stamps','stamp-'+p.id,'<i>'+icon(p.water?'waves':'mountain')+'</i>'+p.name+'<small></small>',()=>{
    $('book').close();
    choose(p);
  });
}
function arrows() {
  $('prev').disabled = rail.scrollLeft<3;
  $('next').disabled = rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-3;
}
rail.addEventListener('scroll',arrows);
new ResizeObserver(arrows).observe(rail);
$('prev').onclick = ()=>rail.scrollBy({left:-rail.clientWidth*.82,behavior});
$('next').onclick = ()=>rail.scrollBy({left:rail.clientWidth*.82,behavior});
$('shuffle').onclick = ()=>{
  const rest = places.filter(p=>p!==current);
  const unseen = rest.filter(p=>!stampDate(p));
  const pool = unseen.length?unseen:rest;
  choose(pool[Math.floor(Math.random()*pool.length)]);
};
$('enter').onclick = enter;
$('back').onclick = goBack;
$('about').onclick = ()=>$('manual').showModal();
$('passport').onclick = ()=>{ updatePassport(); $('book').showModal(); };
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
document.addEventListener('keydown',event=>{
  if(visiting && event.key==='Escape') goBack();
});
$('stamp').onclick = ()=>{
  if(stampDate(current)) return updatePassport();
  try {
    localStorage.setItem(stampKey(current),date());
    updatePassport();
    toast('已收集「'+current.name+'」印章，回到冒险可得 10 金币');
  } catch {
    toast('浏览器无法保存印章，请检查本地存储设置');
  }
};
window.addEventListener('storage',updatePassport);
window.addEventListener('pageshow',updatePassport);
window.addEventListener('popstate',()=>{ if(ready) route(); });

$('photo').onclick = ()=>{
  const source = snapshot();
  const card = document.createElement('canvas');
  const w = card.width = source.width, h = card.height = source.height;
  const ctx = card.getContext('2d');
  ctx.drawImage(source,0,0);
  const unit = Math.min(w,h)/32;
  const shadow = ctx.createLinearGradient(0,h-unit*10,0,h);
  shadow.addColorStop(0,'#03081300');
  shadow.addColorStop(1,'#030813e6');
  ctx.fillStyle = shadow;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#ffcd89';
  ctx.font = 'bold '+unit*.76+'px monospace';
  ctx.fillText('WORLD ATLAS  /  '+date(),unit*1.65,h-unit*5.2);
  ctx.fillStyle = 'white';
  ctx.font = 'bold '+unit*2.05+'px sans-serif';
  ctx.fillText(current.name,unit*1.55,h-unit*2.95);
  ctx.font = unit*.76+'px monospace';
  ctx.fillText(current.en+'  ·  '+coordinates(current),unit*1.65,h-unit*1.55,w-unit*3);
  const filename = current.name+'-'+date()+'.jpg';
  card.toBlob(blob=>{
    if(!blob) return toast('明信片生成失败，请重试');
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    toast('明信片已生成');
  },'image/jpeg',.95);
};
$('enter').disabled = true;
choose(current,false);
await initialize();
ready = true;
$('enter').disabled = false;
route();

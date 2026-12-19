// Pixel-grid rendering. Battle state is resolved before the visual effects play.
function createBattleView(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const images = {};
  let species = 'bud', animation = null;
  let width, height, running = false, visible = false;
  for (const name of ['knight','bud','bat','golem','shield','burst']) {
    const img = new Image();
    img.onload = () => draw(performance.now());
    img.src = 'assets/' + name + '.png';
    images[name] = img;
  }

  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function star(x,y,r,color) {
    box(x-r,y,2*r+1,1,color);
    box(x,y-r,1,2*r+1,color);
  }
  function sprite(name,x,y,zoom,flash=false) {
    const image = images[name];
    if (!image.naturalWidth) return;
    const w = Math.round(image.naturalWidth*zoom);
    const h = Math.round(image.naturalHeight*zoom);
    if (flash) ctx.filter = 'brightness(2.3)';
    ctx.drawImage(image,Math.round(x-w/2),Math.round(y-h),w,h);
    if (flash) ctx.filter = 'none';
  }
  function floatNumber(label,x,y,t,color) {
    if (!label || t < 0 || t > 1) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1,(1-t)*4);
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + (width<270 ? 12 : 16) + 'px monospace';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#302134';
    ctx.fillStyle = color;
    const dy = y - 12*Math.sin(t*2.2);
    ctx.strokeText(label,x,dy);
    ctx.fillText(label,x,dy);
    ctx.restore();
  }
  function sparks(x,y,t,color) {
    if (t<=0 || t>=1) return;
    for (let i=0;i<13;i++) {
      const direction = i * 2.4;
      const radius = (i%3+2)*11*t;
      star(x+Math.cos(direction)*radius,y+Math.sin(direction)*radius+t*t*10,t<.5?1:0,i%2?color:'#fff7d8');
    }
  }
  function draw(now) {
    if (!width || !height) return;
    ctx.clearRect(0,0,width,height);
    const scale = Math.min(height/72,width/127,(height*.855-56)/32);
    const base = Math.round(height*.855);
    const left = width*.263, right = width*.737;
    const clock = reduced.matches ? 0 : now/1000;
    const fx = animation;
    const t = fx ? (now-fx.start)/fx.duration : 2;
    const guard = fx?.action==='guard', heal = fx?.action==='heal', magic = fx?.action==='special';
    const contact = guard ? .54 : .27;
    const hit = t-contact;
    const swing = t>.06 && t<.49 ? Math.sin((t-.06)*Math.PI/.43) : 0;
    const counter = t>.37 && t<.85 ? Math.sin((t-.37)*Math.PI/.48) : 0;
    let catX=left, foeX=right;
    if (!magic && !guard && !heal) catX+=swing**2*(right-left-28*scale);
    if (fx?.retaliate) foeX-=counter**2*(right-left-27*scale);
    if (hit>=0 && hit<.14 && !heal) foeX+=6*Math.sin(22*hit);
    if (t>.6 && t<.78 && fx?.incoming) catX-=5*Math.sin((t-.6)*17);
    for(let i=0;i<26;i++) {
      const x=(i*59+Math.sin(clock+i)*6+width)%width;
      const y=height*(.45+.4*((i*31)%47)/47)+Math.cos(clock*1.3+i)*8;
      if (Math.sin(clock*2+i)>.15) star(x,y,i%6?0:1,'#fffab2');
    }
    const shadow = (x,r) => {
      ctx.fillStyle='#4d2b3277';
      ctx.beginPath(); ctx.ellipse(x,base,r*scale,scale*2.4,0,0,Math.PI*2); ctx.fill();
    };
    shadow(catX,17); shadow(foeX,16);
    const catY = base-Math.round(Math.sin(clock*3))-(!heal&&!magic&&!guard?Math.round(8*swing):0);
    const hop = species==='bat'?10+4*Math.sin(clock*4):Math.max(0,Math.sin(clock*3.8))*3;
    const foeY = base-Math.round(hop+counter*5);
    sprite('knight',catX,catY,scale,fx?.incoming && t>.6 && t<.72);
    sprite(species,foeX,foeY,scale*(species==='bud'?1.1:1),!heal && hit>0 && hit<.12);
    if (!fx || t>=1) return;
    if (guard && t<.74) sprite('shield',left+11*scale,base-4*scale,scale*1.2);
    if (magic && t<.3) sprite('burst',right,Math.round(base*(t/.3)-5),scale*1.6);
    if (!guard && !heal && hit>=0 && hit<.17) {
      for (let i=0;i<22;i++) {
        const x=right+(i-11)*scale*1.5, y=base-(i+2)*scale*1.2;
        box(x,y,3,4,magic?'#e775fc':'#fff8a0');
        box(x,y,2,2,'#fff');
      }
    }
    if (fx.outgoing) {
      sparks(foeX,foeY-13*scale,hit*3,magic?'#da79ff':'#ffcf32');
      floatNumber('−'+fx.outgoing,foeX,base-scale*30,hit*1.8,magic?'#ffc2ff':'#fff99d');
    }
    if (fx.healing) {
      sparks(left,base-scale*17,t*2,'#8cfa8c');
      floatNumber('+'+fx.healing,left,base-scale*32,t*1.6,'#afff8c');
    }
    if (fx.retaliate) {
      sparks(left+scale*8,base-scale*13,(t-.6)*3,guard?'#56f9ff':'#ff8052');
      floatNumber(fx.incoming?'−'+fx.incoming:'BLOCK',left,base-32*scale,(t-.6)*2.5,guard?'#9ffbff':'#ff9a83');
    }
  }

  let last = 0;
  function frame(now) {
    if (!visible || reduced.matches) { running=false; return; }
    if (now-last>30) { draw(now); last=now; }
    requestAnimationFrame(frame);
  }
  function play() {
    if (visible && !running && !reduced.matches) {
      running=true;
      requestAnimationFrame(frame);
    }
  }
  new ResizeObserver(() => {
    width = canvas.width = Math.round(canvas.clientWidth/2);
    height = canvas.height = Math.round(canvas.clientHeight/2);
    ctx.imageSmoothingEnabled = false;
    draw(performance.now());
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; play(); }).observe(canvas);
  reduced.addEventListener('change',play);
  return {
    monster(name) {
      species=name;
      draw(performance.now());
    },
    animate(effect,done) {
      if (reduced.matches) { done(); return; }
      animation = {...effect,start:performance.now(),duration:effect.retaliate?780:570};
      setTimeout(()=>{
        animation=null;
        draw(performance.now());
        done();
      },animation.duration);
    }
  };
}

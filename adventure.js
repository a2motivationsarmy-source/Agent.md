(() => {
  const $ = id => document.getElementById(id);
  const key = 'orange-knight:v1';
  const view = createBattleView($('battle'));
  const monsters = [
    {id:'bud', name:'芽芽怪', map:'青苔谷', hp:60, moves:[8,22,9,7], strike:'叶片冲撞'},
    {id:'bat', name:'暮翼蝠', map:'落霞林', hp:82, moves:[10,12,24,9], strike:'疾风突袭'},
    {id:'golem', name:'岩冠王', map:'星落堡', hp:120, moves:[26,14,11,28,13], strike:'碎石拳'}
  ];
  const fresh = () => ({
    stage:0, turn:0, hp:60, enemy:60, energy:0, xp:0, gold:0,
    sword:0, armor:0, rubies:0, jades:0, potions:2, claims:{}, stamps:{}, sound:false
  });
  let game = fresh();
  let busy = false;
  let audio;
  const enemy = () => monsters[game.stage%3];
  const chapter = () => Math.floor(game.stage/3)+1;
  const level = () => Math.floor(game.xp/60)+1;
  const maxHp = () => 60 + (level()-1)*6 + (game.armor+game.jades)*10;
  const power = () => 12 + (level()-1)*2 + (game.sword+game.rubies)*2;
  const maxFoe = () => enemy().hp + (chapter()-1)*32;
  const move = () => enemy().moves[game.turn % enemy().moves.length];
  const heavy = () => move() >= 20;
  const danger = () => move() + (chapter()-1)*3;
  const ended = () => !game.hp || !game.enemy;
  const reward = () => [[24,12],[36,18],[60,30]][game.stage%3];
  function warning() {
    $('game-warning').hidden=false;
    $('game-warning').textContent='游戏进度未能存入浏览器，当前页面仍可继续玩。';
  }
  function load() {
    if (!$('game-warning').hidden) return;
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && Number.isSafeInteger(data.stage) && data.stage>=0) game = {...fresh(), ...data};
    } catch { warning(); }
  }
  function save() {
    try {
      localStorage.setItem(key,JSON.stringify(game));
      $('game-warning').hidden = true;
    } catch { warning(); }
  }
  function award(xp,gold) {
    const old = maxHp();
    game.xp+=xp;
    game.gold+=gold;
    if (game.hp>0) game.hp+=maxHp()-old;
  }
  function sound(notes) {
    if (!game.sound || !window.AudioContext) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(), gain=audio.createGain();
        const start=audio.currentTime+i*.082;
        osc.type='square';
        osc.frequency.value=hz;
        gain.gain.setValueAtTime(.035,start);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.12);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start+.13);
      });
    } catch { /* Audio is optional. */ }
  }

  const bonuses = [25,15,20];
  const quests = [...$('quest-list').children];
  function daily() {
    const date = dayKey(new Date());
    const plan = read('planning-workbench:'+date);
    const completed = [
      Boolean(read(entryKey(date))),
      plan?.tasks?.some(task=>task.done),
      plan?.reflection?.trim()
    ];
    const claimed = game.claims[date] || 0;
    let flags = claimed, bonus=0;
    quests.forEach((el,index)=>{
      const bit=1<<index;
      if (completed[index] && !(flags&bit)) {
        bonus+=bonuses[index];
        flags|=bit;
      }
      el.classList.toggle('cleared',Boolean(flags&bit));
      el.querySelector('span').textContent=flags&bit?'✓ 已领取':'+'+bonuses[index];
    });
    $('progress-label').textContent=quests.filter(el=>el.classList.contains('cleared')).length+' / 3';
    if (bonus) {
      game.claims[date]=flags;
      award(bonus,bonus);
      save();
      $('quest-status').textContent='委托完成！获得 '+bonus+' 金币和 '+bonus+' 经验。';
      sound([523,659,784]);
    } else if ($('quest-status').dataset.day!==date) {
      $('quest-status').textContent='完成后自动领取等量金币和经验。';
    }
    $('quest-status').dataset.day=date;
  }

  function health(id,value,max) {
    $(id+'-hp').max=max;
    $(id+'-hp').value=value;
    $(id+'-count').textContent=value+'/'+max;
  }
  const goods = [
    {id:'buy-blade',price:()=>30+game.sword*15,buy:()=>game.sword++,label:'攻击 +2'},
    {id:'buy-shield',price:()=>25+game.armor*15,buy:()=>{
      game.armor++;
      if(game.hp>0) game.hp+=10;
    },label:'生命上限 +10'},
    {id:'buy-potion',price:()=>10,buy:()=>game.potions++,label:'药水 +1'}
  ];
  function displayShop() {
    $('wallet').textContent='金币 '+game.gold+'　攻击 '+power()+'　生命上限 '+maxHp()+'　药水 '+game.potions;
    for (const item of goods) {
      const el=$(item.id);
      el.querySelector('b').textContent=item.price()+' 金币';
      el.disabled=game.gold<item.price() || busy;
    }
  }
  function render() {
    const monster=enemy();
    $('field').dataset.area=game.stage%3;
    $('stage').textContent=chapter()+'-'+(game.stage%3+1)+'　'+monster.map;
    $('hero-level').textContent='Lv.'+level();
    $('monster').textContent=monster.name;
    $('foe-level').textContent=game.stage%3===2?'BOSS':'Lv.'+(game.stage+1);
    $('gold').textContent=game.gold;
    $('gold').parentElement.title='冒险商店，现有 '+game.gold+' 金币';
    $('xp').textContent='EXP '+game.xp%60+' / 60';
    $('sound').setAttribute('aria-pressed',game.sound);
    $('hero-level').title='当前攻击 '+power();
    health('hero',game.hp,maxHp());
    health('foe',game.enemy,maxFoe());
    view.monster(monster.id);
    $('intent').textContent='第 '+(game.turn+1)+' 回合 · '+(heavy()?'蓄力重击':monster.strike);
    $('intent').classList.toggle('danger',heavy());
    $('combat-note').textContent=heavy()?'即将受到 '+danger()+' 点伤害，格挡可完美反击！':'敌方将造成 '+danger()+' 点伤害';
    $('attack-power').textContent=power()+' 伤害';
    $('energy').textContent=game.energy===3?power()*3+' 伤害':'能量 '+game.energy+'/3';
    $('potions').textContent='剩余 '+game.potions;
    $('special').classList.toggle('charged',game.energy===3);
    $('attack').disabled=$('guard').disabled=busy || ended();
    $('special').disabled=busy || ended() || game.energy<3;
    $('heal').disabled=busy || ended() || !game.potions || game.hp>=maxHp();
    $('outcome').hidden=!ended() || busy;
    if (ended() && !busy) {
      const won=!game.enemy;
      const treasure = won && game.stage%3===2;
      $('treasure').hidden=!treasure;
      $('continue').hidden=treasure;
      const [xp,gold]=reward();
      $('verdict').textContent=won?'击败了'+monster.name+'！':'骑士需要休息';
      $('loot').textContent=won?'经验 +'+xp+'　金币 +'+gold:'试试格挡重击，攒满能量再反击。';
      $('continue').textContent=won?'前往下一关 →':'满血再战';
      $('intent').textContent=won?'战斗胜利':'挑战失败';
      $('combat-note').textContent=won?'下一站 · '+monsters[(game.stage+1)%3].map:'金币和经验已保留';
    }
    displayShop();
  }

  function act(action) {
    if (busy || $(action).disabled || $('adventure').hidden) return;
    load();
    if (ended() || (action==='special' && game.energy<3) ||
      (action==='heal' && (!game.potions || game.hp>=maxHp()))) return render();
    const fx = {action, outgoing:0, incoming:0, healing:0};
    const block = action==='guard';
    const special = action==='special';
    if (action==='heal') {
      game.potions--;
      fx.healing=Math.min(maxHp()-game.hp,30);
      game.hp+=fx.healing;
    } else {
      const factor=special ? 3 : block ? (heavy()?1.5:.25) : 1;
      fx.outgoing=Math.min(game.enemy,Math.floor(power()*factor));
      game.enemy-=fx.outgoing;
      game.energy=special?0:Math.min(3,game.energy+1);
    }
    fx.retaliate=game.enemy>0 && !special;
    if (fx.retaliate) {
      fx.incoming=block ? (heavy()?0:Math.ceil(danger()/3)) : danger();
      game.hp=Math.max(0,game.hp-fx.incoming);
    }
    game.turn++;
    if (!game.enemy) award(...reward());
    save();
    busy=true;
    for (const button of document.querySelectorAll('.moves button')) button.disabled=true;
    $('intent').textContent=({attack:'挥剑斩击！',guard:fx.incoming?'架盾防御！':'完美反击！',special:'星落斩！',heal:'喝下药水！'})[action];
    $('combat-note').textContent=fx.healing?'生命 +'+fx.healing:'造成 '+fx.outgoing+' 点伤害';
    sound(({attack:[220,440],guard:[330,277],special:[523,659,784,1047],heal:[392,523,659]})[action]);
    view.animate(fx,()=>{
      busy=false;
      load();
      render();
      if (ended()) {
        sound(game.hp ? [523,659,784,1047] : [330,247,196]);
        if (!$('adventure').hidden && !document.querySelector('dialog[open]')) {
          $($('treasure').hidden?'continue':'ruby').focus({preventScroll:true});
        }
      }
    });
  }
  const moves=['attack','guard','special','heal'];
  for (const action of moves) $(action).onclick=()=>act(action);
  window.addEventListener('keydown',event=>{
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,dialog,[contenteditable]')) return;
    const action=moves[Number(event.key)-1];
    if (action && !document.querySelector('dialog[open]')) act(action);
  });
  function advance(prize) {
    load();
    if (!ended()) return render();
    if (!game.enemy && game.stage%3===2) {
      if (!prize) return render();
      game[prize]++;
      sound([587,740,880]);
    }
    if (!game.enemy) game.stage++;
    game.enemy=maxFoe();
    game.hp=maxHp();
    game.turn=game.energy=0;
    save();
    render();
    $('attack').focus({preventScroll:true});
  }
  $('continue').onclick=()=>advance();
  $('ruby').onclick=()=>advance('rubies');
  $('jade').onclick=()=>advance('jades');
  $('sound').onclick=()=>{
    load();
    game.sound=!game.sound;
    save();
    $('sound').setAttribute('aria-pressed',game.sound);
    sound([523,784]);
  };
  $('help').onclick=()=>$('guide').showModal();
  $('shop').onclick=()=>{
    load();
    displayShop();
    $('purchase').textContent='通过每日委托和战斗获得金币。';
    $('storefront').showModal();
  };
  for (const item of goods) {
    $(item.id).onclick=()=>{
      load();
      if (game.gold<item.price() || busy) return displayShop();
      game.gold-=item.price();
      item.buy();
      save();
      render();
      $('purchase').textContent='购买成功！'+item.label;
      sound([659,988]);
    };
  }
  // The atlas only writes dated stamps. Keep each award in the same save as
  // its claim flag, independently of the three daily journal quests.
  const destinations = ['horn','lofoten','fuji','canyon','everest','bora','quito','kili','milford'];
  function travelRewards() {
    let count = 0, bonus = 0;
    try {
      for (const id of destinations) {
        if (!localStorage.getItem('cat-atlas:stamp:'+id)) continue;
        count++;
        if (game.stamps[id]) continue;
        game.stamps[id] = true;
        bonus += 10;
      }
    } catch { warning(); return; }
    $('atlas-count').textContent=count+' / '+destinations.length;
    if (bonus) {
      award(0,bonus);
      save();
      $('atlas-status').textContent='旅行奖励已入账，获得 '+bonus+' 金币';
    } else if (count===destinations.length) {
      $('atlas-status').textContent='已集齐全部旅行印章';
    }
  }
  function sync() {
    load();
    daily();
    travelRewards();
    if (!busy) render();
  }
  window.addEventListener('journal-saved',sync);
  window.addEventListener('storage',event=>{
    if (event.key===key || event.key?.startsWith('cat-atlas:stamp:') || event.key?.startsWith('planning-workbench:') || event.key?.startsWith('life-workbench:entry:')) sync();
  });
  window.addEventListener('pageshow',sync);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) sync(); });
  setInterval(sync,30000);
  sync();
})();

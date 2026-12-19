'use strict';
const $ = id => document.getElementById(id);
const paths = {
  arrow: 'M5 19 19 5M7 5h12v12',
  down: 'm6 9 6 6 6-6', left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6',
  link: 'M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 1 0-7-7l-2 2M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 1 0 7 7l2-2',
  close: 'm6 6 12 12M18 6 6 18', download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  trash: 'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  check: 'm4 12 5 5L20 6',
};

function icon(name) {
  const el = document.createElement('i');
  if (!paths[name]) {
    el.dataset.sprite = name;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  el.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' + paths[name] + '"/></svg>';
  el.dataset.icon = name;
  return el;
}
document.querySelectorAll('[data-icon]').forEach(el => el.replaceWith(icon(el.dataset.icon)));
function make(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
const pad = n => String(n).padStart(2, '0');
const dayKey = d => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-');
const localDate = id => new Date(id + 'T12:00:00');
const dateLabel = id => localDate(id).toLocaleDateString('zh-CN', {dateStyle:'full'});
const prefix = 'life-workbench:';
const entryKey = id => prefix + 'entry:' + id;
const draftKey = id => prefix + 'draft:' + id;
const settingsKey = prefix + 'reminder';
let today = dayKey(new Date());
let selected = today;
let month = localDate(today);
month.setDate(1);

function warn(message) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    warn('无法读取本地数据，请检查浏览器的存储权限。');
    return null;
  }
}
function store(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    warn('未能保存，请先复制文字，再检查浏览器的存储权限或剩余空间。');
    return false;
  }
}

const moods = ['开心','平静','一般','低落','疲惫'];
function face(index) {
  const img = make('img');
  img.alt = '';
  img.src = 'assets/mood-' + index + '.png';
  return img;
}
let mood = null;
let unsaved = false;
function setMood(index) {
  mood = index;
  Array.from($('moods').children).forEach((button, i) => {
    button.setAttribute('aria-pressed', i === mood);
  });
}
moods.forEach((label, i) => {
  const button = make('button');
  button.type = 'button';
  button.dataset.mood = i;
  button.append(face(i), label);
  button.onclick = () => {
    setMood(mood === i ? null : i);
    draft();
  };
  $('moods').append(button);
});

function status(text, symbol = 'check') {
  $('status').replaceChildren(icon(symbol), text);
}
function updateCount() {
  $('count').textContent = $('note').value.length + ' / 3000';
}
function draft() {
  const text = $('note').value;
  updateCount();
  const entry = read(entryKey(selected));
  const changed = text !== (entry?.text ?? '') || mood !== (entry?.mood ?? null);
  unsaved = !store(draftKey(selected), changed ? {text, mood} : null);
  $('erase').hidden = !entry && !changed;
  if (!unsaved && !changed) {
    if (entry) status('已保存');
    else status('自动存草稿', 'clock');
    return;
  }
  status(unsaved ? '草稿未保存' : '草稿已保存', 'clock');
}
$('note').oninput = draft;
window.onbeforeunload = event => {
  if (unsaved) {
    event.preventDefault();
    event.returnValue = true;
  }
};

function openDay(id, focus = false) {
  if (unsaved && !confirm('草稿保存失败，离开会丢失修改。仍要离开吗？')) return;
  unsaved = false;
  selected = id;
  month = localDate(id);
  month.setDate(1);
  const entry = read(entryKey(id));
  const pending = read(draftKey(id));
  const data = pending || entry;
  $('note').value = data?.text || '';
  setMood(data?.mood ?? null);
  updateCount();
  $('entry-title').textContent = id === today ? '记录今天' : (month.getMonth()+1) + '月' + Number(id.slice(-2)) + '日';
  $('back').hidden = id === today;
  $('erase').hidden = !entry && !pending;
  if (pending) status('草稿已保存','clock');
  else if (entry) status('已保存');
  else status('自动存草稿','clock');
  showHistory(false);
  renderCalendar();
  renderPlan();
  if (focus) {
    $('journal').scrollIntoView({block:'nearest'});
    $('note').focus({preventScroll:true});
  }
}
$('entry-form').onsubmit = event => {
  event.preventDefault();
  const text = $('note').value.trim();
  if (!text && mood === null) {
    status('写一句或选个心情','edit');
    $('note').focus();
    return;
  }
  if (!store(entryKey(selected), {text, mood})) {
    status('未保存','edit');
    return;
  }
  unsaved = false;
  store(draftKey(selected), null);
  warn('');
  $('erase').hidden = false;
  status('已保存');
  window.dispatchEvent(new Event('journal-saved'));
  renderCalendar();
  renderEntries();
  checkReminder();
};
$('erase').onclick = () => {
  if (!confirm('删除 ' + selected + ' 的日记和草稿？原来的规划和复盘会保留。')) return;
  if (store(draftKey(selected), null) && store(entryKey(selected), null)) {
    openDay(selected);
    checkReminder();
  }
};
$('back').onclick = $('today').onclick = () => openDay(today);

function renderCalendar() {
  const year = month.getFullYear(), m = month.getMonth();
  $('month').textContent = year + '年' + (m+1) + '月';
  $('next').disabled = dayKey(new Date(year,m+1,1)) > today;
  const grid = $('days');
  grid.replaceChildren();
  for (const label of '一二三四五六日') grid.append(make('span', label));
  const offset = (month.getDay()+6)%7;
  const last = new Date(year,m+1,0).getDate();
  const cells = Math.ceil((offset+last)/7)*7;
  let total = 0;
  for (let n=1-offset; n<=cells-offset; n++) {
    const date = new Date(year,m,n);
    const id = dayKey(date);
    const button = make('button', String(date.getDate()));
    const entry = read(entryKey(id));
    const recorded = Boolean(entry);
    if (moods[entry?.mood]) {
      button.dataset.mood = entry.mood;
      button.title = id + ' · ' + moods[entry.mood];
      button.setAttribute('aria-description', moods[entry.mood]);
    }
    if (recorded) button.classList.add('recorded');
    if (date.getMonth() !== m) button.classList.add('other');
    else if (recorded) total++;
    if (id === today) button.classList.add('now');
    if (id === selected) button.classList.add('selected');
    button.setAttribute('aria-label', id + (recorded ? ' 已记录' : ''));
    button.setAttribute('aria-pressed', id === selected);
    button.disabled = id > today;
    button.onclick = () => openDay(id,true);
    grid.append(button);
  }
  $('total').textContent = total;
}
$('prev').onclick = () => { month.setMonth(month.getMonth()-1); renderCalendar(); };
$('next').onclick = () => { month.setMonth(month.getMonth()+1); renderCalendar(); };
$('month').onclick = () => { month = localDate(today); month.setDate(1); renderCalendar(); };

function entries() {
  try {
    return Object.keys(localStorage)
      .filter(key => /^life-workbench:entry:\d{4}-\d\d-\d\d$/.test(key))
      .sort().reverse().map(key => ({id:key.slice(-10), ...read(key)}))
      .filter(entry => typeof entry.text === 'string');
  } catch {
    warn('无法读取日记，请检查浏览器的存储权限。');
    return [];
  }
}
let year = new Date().getFullYear();
for (const [index,label] of [...moods,'仅文字'].entries()) {
  const key = make('span', label);
  key.dataset.mood = index;
  $('legend').append(key);
}
function renderYear(all) {
  const records = new Map(all.map(e => [e.id,e]));
  $('year-label').textContent = year + '年';
  $('next-year').disabled = year >= Number(today.slice(0,4));
  const grid = $('pixels');
  grid.replaceChildren();
  for (let m = 0; m < 12; m++) {
    grid.append(make('small', (m+1) + '月'));
    const last = new Date(year,m+1,0).getDate();
    for (let d = 1; d <= 31; d++) {
      const id = [year,pad(m+1),pad(d)].join('-');
      const record = records.get(id);
      const cell = make(record ? 'button' : 'span');
      if (d > last) cell.className = 'gap';
      else if (record) {
        cell.dataset.mood = record.mood ?? 5;
        cell.title = id + ' · ' + (moods[record.mood] || '仅文字');
        cell.setAttribute('aria-label',cell.title);
        cell.onclick = () => openDay(id,true);
      } else cell.title = id;
      grid.append(cell);
    }
  }
}
$('past-year').onclick = () => { year--; renderYear(entries()); };
$('next-year').onclick = () => { year++; renderYear(entries()); };

function renderEntries(limit = 12) {
  const recent = $('history').hidden;
  const el = recent ? $('entries') : $('results');
  const query = recent ? '' : $('query').value.trim().toLowerCase();
  const all = entries();
  if (!recent && !query) renderYear(all);
  $('year-panel').hidden = Boolean(query);
  const filtered = recent ? all.slice(0,3) : all.filter(({id,text,mood}) =>
    [id,text,moods[mood]].join(' ').toLowerCase().includes(query));
  $('export').disabled = !all.length;
  el.replaceChildren();
  $('more').hidden = filtered.length <= limit;
  $('more').onclick = () => renderEntries(limit + 12);
  for (const {id,text,mood} of filtered.slice(0,limit)) {
    const button = make('button', '', 'item');
    const content = make('span');
    const label = [dateLabel(id), moods[mood]].filter(Boolean).join(' · ');
    content.append(make('small',label), make('span',text || moods[mood],'snippet'));
    button.append(moods[mood] ? face(mood) : icon('book'),content,icon('right'));
    button.onclick = () => openDay(id,true);
    el.append(button);
  }
  if (!filtered.length) el.append(make('p',query ? '没有匹配的记录。' : '还没有记录，写下今天的第一笔吧。','empty'));
}
let currentView = 'play';
function switchView(view) {
  currentView = view;
  for (const id of ['home','archive','play']) {
    if (id === view) $(id).setAttribute('aria-current','page');
    else $(id).removeAttribute('aria-current');
  }
  $('adventure').hidden = $('quests').hidden = view !== 'play';
  document.querySelector('.scene').hidden = view === 'play';
}
$('play').onclick = () => {
  switchView('play');
  showHistory(false);
  window.scrollTo(0,0);
};
$('home').onclick = () => {
  switchView('home');
  openDay(today);
  window.scrollTo(0,0);
};
$('write-quest').onclick = () => openDay(today,true);

function showHistory(show) {
  $('journal').hidden = $('recent').hidden = show;
  $('history').hidden = !show;
  switchView(show ? 'archive' : currentView === 'play' ? 'play' : 'home');
  if (show) {
    $('query').value = '';
    year = Number(selected.slice(0,4));
  }
  renderEntries();
}
$('archive').onclick = $('all').onclick = () => {
  showHistory(true);
  $('history').scrollIntoView({block:'nearest'});
};
$('query').oninput = () => renderEntries();
function download(name, content, type) {
  const a = make('a');
  a.href = URL.createObjectURL(new Blob([content],{type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),10000);
}
$('export').onclick = () => {
  const text = entries().map(e => [e.id,moods[e.mood],e.text].filter(Boolean).join('\n')).join('\n\n');
  download('日常小站-' + today + '.txt',text,'text/plain;charset=utf-8');
};

// The existing planner owns its data. A diary only receives an explicit copy.
function planItems() {
  const plan = read('planning-workbench:' + selected);
  const tasks = Array.isArray(plan?.tasks) ? plan.tasks : [];
  const items = tasks.map(t => ({text:t.text,done:t.done,copy:(t.done?'已完成':'待办') + ' · ' + t.text}));
  if (plan?.reflection?.trim()) items.push({text:'复盘 · ' + plan.reflection,copy:'复盘 · ' + plan.reflection});
  return items;
}
$('original').hidden = location.origin === $('original').querySelector('a').origin;
function renderPlan() {
  $('plan-title').textContent = selected === today ? '今日规划' : '当日规划';
  const items = planItems();
  $('preview').replaceChildren();
  if (!items.length) $('preview').append(make('p','这天还没有事件或复盘。','empty'));
  for (const item of items.slice(0,3)) {
    const row = make('div','',item.done?'plan done':'plan');
    row.append(icon(item.done ? 'check' : item.done === false ? 'clock' : 'book'),item.text);
    $('preview').append(row);
  }
}
$('attach').onclick = () => {
  const items = planItems();
  $('plan-date').textContent = dateLabel(selected) + (items.length ? ' · 选择要写进日记的内容' : ' · 还没有事件或复盘');
  $('choices').replaceChildren();
  for (const item of items) {
    const row = make('label','','plan');
    const box = make('input');
    box.type = 'checkbox';
    box.value = item.copy;
    row.append(box,item.copy);
    $('choices').append(row);
  }
  $('insert').disabled = true;
  $('plan-dialog').showModal();
};
$('choices').onchange = () => {
  $('insert').disabled = !$('choices').querySelector(':checked');
};
$('insert').onclick = () => {
  const selectedItems = Array.from($('choices').querySelectorAll(':checked'),box => box.value);
  const text = [$('note').value,...selectedItems].filter(Boolean).join('\n');
  if (text.length > 3000) {
    alert('加入后超过 3000 字，请减少选中的内容。');
    return;
  }
  $('note').value = text;
  draft();
  $('plan-dialog').close();
  $('note').focus();
};

const defaults = {enabled:true,time:'21:00'};
let settings = read(settingsKey) || defaults;
function checkReminder() {
  $('clock').textContent = settings.enabled ? settings.time : '已关闭';
  $('settings').classList.toggle('active',settings.enabled);
  const due = new Date().toTimeString().slice(0,5) >= settings.time;
  $('reminder').hidden = !settings.enabled || !due || settings.dismissed === today || !!read(entryKey(today));
}
$('write').onclick = () => openDay(today,true);
$('dismiss').onclick = () => {
  settings.dismissed = today;
  store(settingsKey,settings);
  checkReminder();
};
for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close();
}
$('settings').onclick = () => {
  $('alarm').value = settings.time;
  $('enabled').checked = settings.enabled;
  $('settings-dialog').showModal();
};
$('settings-form').onsubmit = event => {
  event.preventDefault();
  const next = {enabled:$('enabled').checked,time:$('alarm').value};
  if (store(settingsKey,next)) {
    settings = next;
    checkReminder();
    warn('');
  }
  $('settings-dialog').close();
};
$('ics').onclick = () => {
  if (!$('alarm').reportValidity()) return;
  const now = new Date();
  const time = $('alarm').value;
  const start = localDate(today);
  if (now.toTimeString().slice(0,5) >= time) start.setDate(start.getDate()+1);
  const link = new URL('life.html',location.href);
  const lines = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daily Station//Life//ZH',
    'BEGIN:VEVENT','UID:daily-journal@' + (link.hostname || 'localhost'),
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g,'').slice(0,15) + 'Z',
    'DTSTART:' + dayKey(start).replaceAll('-','') + 'T' + time.replace(':','') + '00',
    'DURATION:PT10M','RRULE:FREQ=DAILY','SUMMARY:记录今天的生活',
    'URL:' + link.href,'DESCRIPTION:日常小站 ' + link.href,
    'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:记录今天的生活',
    'END:VALARM','END:VEVENT','END:VCALENDAR',''
  ];
  download('每日生活提醒.ics',lines.join('\r\n'),'text/calendar;charset=utf-8');
};
function refresh() {
  const next = dayKey(new Date());
  if (today !== next) {
    const follow = selected === today && $('history').hidden && !unsaved && !$('plan-dialog').open;
    today = next;
    if (follow) openDay(today);
    else {
      $('back').hidden = false;
      $('entry-title').textContent = selected.slice(5);
      renderCalendar();
    }
  }
  $('date').replaceChildren(dateLabel(today).replace('星期', '  星期'));
  $('date').dateTime = today;
  renderPlan();
  checkReminder();
}
window.addEventListener('storage',event => {
  if (event.key === settingsKey) settings = read(settingsKey) || defaults;
  if (event.key?.startsWith(prefix)) {
    renderCalendar();
    renderEntries();
  }
  refresh();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(refresh, 15000);
openDay(today);
refresh();

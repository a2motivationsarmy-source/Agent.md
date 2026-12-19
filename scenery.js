// Both pages share the scene preference, independently of their daily records.
(() => {
  const choice = document.getElementById('scene');
  const key = 'life-workbench:scene';
  function draw() {
    const hour = new Date().getHours();
    const auto = hour < 6 || hour >= 19 ? 'night' : hour >= 17 ? 'sunset' : 'day';
    document.documentElement.dataset.scene = choice.value === 'auto' ? auto : choice.value;
  }
  function restore() {
    try { choice.value = localStorage.getItem(key) || 'auto'; } catch {}
    if (!choice.value) choice.value = 'auto';
    draw();
  }
  choice.onchange = () => {
    draw();
    try { localStorage.setItem(key, choice.value); } catch {}
  };
  window.addEventListener('storage', event => { if (event.key === key) restore(); });
  document.addEventListener('visibilitychange', draw);
  setInterval(draw, 60000);
  restore();
})();

(() => {
  'use strict';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controllers = new Map();
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const smooth = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

  function mount(element) {
    if (!element) return null;
    if (controllers.has(element)) return controllers.get(element);
    let words;
    try { words = JSON.parse(element.dataset.words || '[]'); } catch { words = []; }
    if (!Array.isArray(words)) words = [];
    words = words.filter((word) => typeof word === 'string' && word.trim()).map((word) => word.trim());
    if (!words.length) return null;
    const steps = words.length - 1;
    const sizes = words.map((word) => {
      const sizer = document.createElement('span');
      sizer.className = 'word-reel__sizer';
      sizer.textContent = word;
      sizer.setAttribute('aria-hidden', 'true');
      return sizer;
    });
    const rows = words.map((word) => {
      const row = document.createElement('span');
      row.className = 'word-reel__word';
      row.textContent = word;
      row.setAttribute('aria-hidden', 'true');
      return row;
    });
    element.replaceChildren(...sizes, ...rows);
    let progress = 0;
    let lastPosition = '';
    let lastWord = '';
    const controller = {
      update(value) {
        progress = clamp(Number.isFinite(value) ? value : 0);
        let position = 0;
        if (!motion.matches && steps) {
          const scaled = progress * steps;
          const step = Math.min(steps - 1, Math.floor(scaled));
          const local = scaled - step;
          // One transition per option, with a readable stop between each one.
          position = step + smooth((local - .3) / .4);
        }
        const key = position.toFixed(4);
        if (key === lastPosition) return;
        lastPosition = key;
        rows.forEach((row, index) => {
          const distance = position - index;
          const opacity = smooth(1 - Math.abs(distance) * 2);
          const offset = motion.matches ? 0 : Math.max(-1, Math.min(1, distance)) * .55;
          row.style.setProperty('opacity', opacity.toFixed(4));
          row.style.setProperty('transform', `translate3d(0, ${offset.toFixed(4)}em, 0)`);
        });
        const word = words[Math.round(position)];
        if (word !== lastWord) element.dataset.activeWord = lastWord = word;
      },
      refresh() { lastPosition = ''; controller.update(progress); },
    };
    controllers.set(element, controller);
    controller.update(0);
    return controller;
  }
  document.querySelectorAll('[data-word-reel]').forEach(mount);
  motion.addEventListener('change', () => controllers.forEach((controller) => controller.refresh()));
  // The hero supplies normalized progress, sharing its existing render loop.
  window.WordReel = Object.freeze({ get: mount });
})();

(() => {
  'use strict';
  const heading = document.querySelector('[data-scroll-write]');
  if (!heading) return;
  const lines = [...heading.querySelectorAll('[data-write-line]')];
  const text = lines.map(line => line.textContent.trim());
  if (!text.join('').length) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const characters = [];
  let shown = 0;
  let frame = 0;
  let near = !('IntersectionObserver' in window);

  heading.setAttribute('aria-label', text.join(' '));
  lines.forEach((line, index) => {
    const fragment = document.createDocumentFragment();
    for (const letter of Array.from(text[index])) {
      const character = document.createElement('span');
      character.className = 'project-write__char';
      character.textContent = letter;
      fragment.append(character);
      characters.push(character);
    }
    line.setAttribute('aria-hidden', 'true');
    line.replaceChildren(fragment);
  });

  function reveal(count) {
    for (let i = Math.min(shown, count); i < Math.max(shown, count); i++) {
      characters[i].classList.toggle('is-visible', i < count);
    }
    shown = count;
  }
  function render() {
    frame = 0;
    // Write as the heading travels from 86% to 42% of the viewport height.
    const progress = motion.matches ? 1 : Math.max(0, Math.min(1,
      (window.innerHeight * .86 - heading.getBoundingClientRect().top) / (window.innerHeight * .44)));
    reveal(Math.floor(progress * characters.length));
  }
  function schedule() {
    if (!frame && !document.hidden) frame = window.requestAnimationFrame(render);
  }
  function cancel() {
    window.cancelAnimationFrame(frame);
    frame = 0;
  }
  if ('IntersectionObserver' in window) {
    const observer = new window.IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near) schedule();
      else {
        cancel();
        reveal(motion.matches || entry.boundingClientRect.top < 0 ? characters.length : 0);
      }
    }, { rootMargin: '50% 0px' });
    observer.observe(heading);
  }
  window.addEventListener('scroll', () => { if (near && !motion.matches) schedule(); }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); else schedule(); });
  motion.addEventListener('change', () => { cancel(); render(); });
  render();
})();

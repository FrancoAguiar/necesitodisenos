(() => {
  'use strict';
  const desktop = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const smoothingMs = 180;
  let target = window.scrollY;
  let expected = window.scrollY;
  let position = window.scrollY;
  let frame = 0;
  let lastTime = 0;

  function stop() {
    window.cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    target = expected = position = window.scrollY;
  }

  function render(time) {
    frame = 0;
    if (document.hidden || !desktop.matches || reducedMotion.matches) {
      stop();
      return;
    }
    const elapsed = lastTime ? Math.min(time - lastTime, 64) : 1000 / 60;
    lastTime = time;
    const current = position;
    const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    target = Math.max(0, Math.min(maximum, target));
    const distance = target - current;
    const next = Math.abs(distance) < 1 ? target
      : current + distance * (1 - Math.exp(-elapsed / smoothingMs));
    position = next;
    window.scrollTo({ top: next, behavior: 'instant' });
    expected = window.scrollY;
    if (Math.abs(target - position) > 0) frame = window.requestAnimationFrame(render);
    else lastTime = 0;
  }

  function onWheel(event) {
    // Touch retains the OS momentum. Modified gestures retain zoom/horizontal scroll.
    if (!desktop.matches || reducedMotion.matches || event.defaultPrevented || !event.cancelable
      || event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)
      || !event.deltaY) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
    const maximum = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const nextTarget = Math.max(0, Math.min(maximum, (frame ? target : window.scrollY) + event.deltaY * unit));
    if (!frame && nextTarget === window.scrollY) return;
    event.preventDefault();
    target = nextTarget;
    if (!frame) {
      position = expected = window.scrollY;
      frame = window.requestAnimationFrame(render);
    }
  }

  function onNativeScroll() {
    // Keyboard, anchors and scrollbar dragging must take over immediately.
    if (frame && Math.abs(window.scrollY - expected) > 2) stop();
  }
  function onKey(event) {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(event.key)) stop();
  }
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('scroll', onNativeScroll, { passive: true });
  window.addEventListener('pointerdown', stop, { passive: true });
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', stop, { passive: true });
  desktop.addEventListener('change', stop);
  reducedMotion.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
  window.addEventListener('pagehide', stop);
})();

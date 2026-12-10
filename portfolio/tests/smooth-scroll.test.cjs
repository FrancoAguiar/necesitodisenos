const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const source = readFileSync(require('node:path').join(__dirname, '../smooth-scroll.js'), 'utf8');
function browser({ desktop = true, reduced = false } = {}) {
  const events = new Map();
  const frames = new Map();
  let id = 0;
  let time = 0;
  const pointer = { matches: desktop, addEventListener: (_, cb) => events.set('pointer-change', cb) };
  const motion = { matches: reduced, addEventListener: (_, cb) => events.set('motion-change', cb) };
  const document = { hidden: false, documentElement: { scrollHeight: 5000 }, addEventListener: (name, cb) => events.set(name, cb) };
  const window = {
    scrollY: 0, innerHeight: 1000,
    matchMedia: (query) => query.includes('reduced') ? motion : pointer,
    addEventListener: (name, cb) => events.set(name, cb),
    requestAnimationFrame: (cb) => { frames.set(++id, cb); return id; },
    cancelAnimationFrame: (id) => frames.delete(id),
    scrollTo: ({ top }) => { window.scrollY = Math.round(top); },
  };
  vm.runInNewContext(source, { window, document });
  function tick() {
    const callbacks = [...frames.values()];frames.clear();time += 1000 / 60;
    callbacks.forEach(cb => cb(time));events.get('scroll')?.();
  }
  function settle() { for (let n = 0; frames.size && n < 240; n++) tick(); assert.equal(frames.size, 0, 'must stop, including with integer scroll positions'); }
  function wheel(deltaY, options = {}) {
    let prevented = false;
    events.get('wheel')({ deltaY, deltaX: 0, deltaMode: 0, cancelable: true, preventDefault() { prevented = true; }, ...options });
    return prevented;
  }
  return { window, motion, document, frames, events, tick, settle, wheel };
}
test('wheel interpolates, accumulates gestures, reverses, and stops exactly at boundaries', () => {
  const page = browser();
  assert.equal(page.wheel(120), true);
  assert.equal(page.window.scrollY, 0);
  page.tick();assert(page.window.scrollY > 0 && page.window.scrollY < 120);
  page.wheel(120);page.settle();assert.equal(page.window.scrollY, 240);
  page.wheel(-120);page.settle();assert.equal(page.window.scrollY, 120);
  page.wheel(10000);page.settle();assert.equal(page.window.scrollY, 4000);
  assert.equal(page.wheel(120), false);
  page.wheel(-10000);page.settle();assert.equal(page.window.scrollY, 0);
  assert.equal(page.wheel(-120), false);
});
test('touch, reduced motion, zoom and horizontal gestures retain native scrolling', () => {
  for (const options of [{ desktop: false }, { reduced: true }]) {
    const page = browser(options);assert.equal(page.wheel(120), false);assert.equal(page.frames.size, 0);
  }
  const page = browser();
  for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { deltaX: 240 }, { defaultPrevented: true }, { cancelable: false }]) assert.equal(page.wheel(120, options), false);
  assert.equal(page.frames.size, 0);
  page.wheel(3, { deltaMode: 1 });page.settle();assert.equal(page.window.scrollY, 48);
  page.wheel(1, { deltaMode: 2 });page.settle();assert.equal(page.window.scrollY, 1048);
});
test('keyboard, external scrolling, preference changes and hidden tabs cancel inertia', () => {
  const page = browser();
  for (const cancel of [
    () => page.events.get('keydown')({key:'End'}),
    () => { page.window.scrollY = 500;page.events.get('scroll')(); },
    () => page.events.get('pointerdown')(),
    () => page.events.get('motion-change')(),
    () => page.events.get('visibilitychange')(),
    () => page.events.get('resize')(),
    () => page.events.get('pagehide')(),
  ]) {
    page.wheel(120);page.tick();cancel();assert.equal(page.frames.size, 0);
  }
});

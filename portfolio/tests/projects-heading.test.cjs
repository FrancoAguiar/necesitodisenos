const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../projects-heading.js'), 'utf8');

function browser({ reduced = false, observer = true, top = 1000 } = {}) {
  const events = new Map(), frames = new Map();
  let id = 0, intersection, position = top;
  const node = (text = '') => {
    const element = { textContent: text, className: '', children: [], attributes: {}, append(child) { this.children.push(child); }, replaceChildren(fragment) { this.children = fragment.children; }, setAttribute(name, value) { this.attributes[name] = value; } };
    element.classList = {
      contains(name) { return element.className.split(' ').includes(name); },
      toggle(name, active) { const names = new Set(element.className.split(' ').filter(Boolean)); if (active) names.add(name); else names.delete(name); element.className = [...names].join(' '); },
    };
    return element;
  };
  const lines = [node('Proyectos en los que'), node('hemos trabajado')];
  const heading = node();
  heading.querySelectorAll = () => lines;
  heading.getBoundingClientRect = () => ({ top: position });
  const document = { hidden: false, querySelector: () => heading, createElement: () => node(), createDocumentFragment: () => node(), addEventListener: (name, fn) => events.set(name, fn) };
  const motion = { matches: reduced, addEventListener: (name, fn) => events.set('motion-change', fn) };
  const window = {
    innerHeight: 1000, matchMedia: () => motion, addEventListener: (name, fn) => events.set(name, fn),
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; }, cancelAnimationFrame(key) { frames.delete(key); },
  };
  if (observer) window.IntersectionObserver = class { constructor(fn) { intersection = fn; } observe() {} };
  vm.runInNewContext(source, { window, document });
  const characters = () => lines.flatMap(line => line.children);
  const visible = () => characters().filter(c => c.classList.contains('is-visible')).map(c => c.textContent).join('');
  const tick = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); };
  const enter = active => intersection?.([{ isIntersecting: active, boundingClientRect: { top: position } }]);
  const scroll = value => { position = value; events.get('scroll')(); tick(); };
  return { heading, lines, characters, visible, frames, events, motion, document, window, tick, enter, scroll, set top(value) { position = value; } };
}

test('scroll writes a prefix, stays still without scrolling, completes and reverses', () => {
  const page = browser();
  assert.equal(page.visible(), '');
  page.enter(true); page.tick();
  page.scroll(640);
  assert.equal(page.visible(), 'Proyectos en los ');
  assert.equal(page.frames.size, 0, 'typing must stop when scrolling stops');
  page.tick(); assert.equal(page.visible(), 'Proyectos en los ');
  page.scroll(400);
  assert.equal(page.visible(), 'Proyectos en los quehemos trabajado');
  page.scroll(750);
  assert.equal(page.visible(), 'Proyecto');
  page.scroll(1000);
  assert.equal(page.visible(), '');
});

test('assistive technology gets the complete phrase; reduced motion and missing observers stay usable', () => {
  const page = browser({ reduced: true });
  assert.equal(page.heading.attributes['aria-label'], 'Proyectos en los que hemos trabajado');
  assert(page.lines.every(line => line.attributes['aria-hidden'] === 'true'));
  assert.equal(page.characters().length, 35);
  assert.equal(page.visible().length, 35);
  page.enter(true); page.tick(); page.scroll(1200);
  assert.equal(page.visible().length, 35);
  assert.equal(page.frames.size, 0);
  page.motion.matches = false; page.events.get('motion-change')();
  assert.equal(page.visible(), '');
  page.motion.matches = true; page.events.get('motion-change')();
  assert.equal(page.visible().length, 35);
  assert.equal(page.characters().length, 35, 'preferences must not duplicate the title');
  const fallback = browser({ observer: false }); fallback.scroll(400);
  assert.equal(fallback.visible().length, 35);
});

test('offscreen and hidden headings do not run frames; active scroll batches and resize refreshes', () => {
  const page = browser();
  page.events.get('scroll')(); assert.equal(page.frames.size, 0);
  page.top = 640; page.enter(true);
  for (let n = 0; n < 20; n++) page.events.get('scroll')();
  assert.equal(page.frames.size, 1);
  page.tick(); assert.equal(page.visible().length, 17); assert.equal(page.frames.size, 0);
  page.window.innerHeight = 800; page.events.get('resize')(); page.tick();
  assert.equal(page.visible(), 'Proy');
  page.events.get('scroll')(); page.document.hidden = true; page.events.get('visibilitychange')();
  assert.equal(page.frames.size, 0);
  page.document.hidden = false; page.events.get('visibilitychange')(); assert.equal(page.frames.size, 1);
  page.events.get('pagehide')(); assert.equal(page.frames.size, 0);
  page.top = -200; page.enter(false); assert.equal(page.visible().length, 35);
  page.events.get('scroll')(); assert.equal(page.frames.size, 0);
  page.events.get('pageshow')(); page.tick(); assert.equal(page.frames.size, 0);
});

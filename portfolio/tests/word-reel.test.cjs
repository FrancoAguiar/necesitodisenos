const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = readFileSync(join(__dirname, '../word-reel.js'), 'utf8');

function browser({ words = ['CREATIVA', 'DE DISEÑO', 'INDEPENDIENTE'], reduced = false, count = 1 } = {}) {
  const listeners = [];
  let writes = 0;
  const node = () => ({
    children: [], attributes: {}, dataset: {}, textContent: '',
    style: { values: {}, setProperty(name, value) { writes++; this.values[name] = value; } },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this.attributes[name] = value; },
  });
  const elements = Array.from({ length: count }, () => {
    const element = node();
    element.dataset.words = JSON.stringify(words);
    return element;
  });
  const motion = { matches: reduced, addEventListener: (_, callback) => listeners.push(callback) };
  const window = { matchMedia: () => motion };
  const document = { createElement: () => node(), querySelectorAll: () => elements };
  vm.runInNewContext(source, { window, document });
  return { elements, window,
    controller: (index = 0) => window.WordReel.get(elements[index]),
    states: (index = 0) => elements[index].children.filter((child) => child.className === 'word-reel__word').map((child) => ({
      word: child.textContent, opacity: Number(child.style.values.opacity), transform: child.style.values.transform,
    })),
    word: (index = 0) => elements[index].dataset.activeWord,
    get writes() { return writes; },
    reduce(value) { motion.matches = value; listeners.forEach((callback) => callback({ matches: value })); },
  };
}

test('scroll passes through words 1, 2 and 3 exactly once, with fading downward motion and exact reverse', () => {
  const page = browser();
  const controller = page.controller();
  assert.deepEqual(page.states().map((word) => word.opacity), [1, 0, 0]);
  controller.update(.25);
  const middle = page.states();
  assert.deepEqual(middle.map((word) => word.opacity), [0, 0, 0], 'finish fading out before the next word fades in');
  assert.match(middle[0].transform, /0\.2750em/);
  assert.match(middle[1].transform, /-0\.2750em/);
  controller.update(.5);
  assert.deepEqual(page.states().map((word) => word.opacity), [0, 1, 0]);
  controller.update(.75);
  assert.deepEqual(page.states().map((word) => word.opacity), [0, 0, 0]);
  controller.update(1);
  assert.deepEqual(page.states().map((word) => word.opacity), [0, 0, 1]);
  controller.update(.25);
  assert.deepEqual(page.states(), middle);
  const forward = [];
  const reverse = [];
  for (let sample = 0; sample <= 100; sample++) {
    controller.update(sample / 100);
    if (forward.at(-1) !== page.word()) forward.push(page.word());
    const states = page.states();
    assert(states.filter((word) => word.opacity > 0).length <= 1, 'word fades must not overlap');
    assert(!(states[0].opacity > 0 && states[2].opacity > 0));
  }
  controller.update(.22);
  assert(page.states()[0].opacity > 0 && page.states()[0].opacity < 1);
  controller.update(.28);
  assert(page.states()[1].opacity > 0 && page.states()[1].opacity < 1);
  for (let sample = 100; sample >= 0; sample--) {
    controller.update(sample / 100);
    if (reverse.at(-1) !== page.word()) reverse.push(page.word());
  }
  assert.deepEqual(forward, ['CREATIVA', 'DE DISEÑO', 'INDEPENDIENTE']);
  assert.deepEqual(reverse, ['INDEPENDIENTE', 'DE DISEÑO', 'CREATIVA']);
  const writes = page.writes;
  controller.update(0);
  assert.equal(page.writes, writes);
});

test('only three word layers are created, with reserved widths and no duplicated cycles', () => {
  const page = browser();
  const element = page.elements[0];
  assert.equal(page.controller(), page.controller());
  assert.equal(element.children.length, 6);
  const sizes = element.children.filter((child) => child.className === 'word-reel__sizer');
  assert.deepEqual(sizes.map((child) => child.textContent), ['CREATIVA', 'DE DISEÑO', 'INDEPENDIENTE']);
  assert.deepEqual(page.states().map((word) => word.word), ['CREATIVA', 'DE DISEÑO', 'INDEPENDIENTE']);
  assert(element.children.every((child) => child.attributes['aria-hidden'] === 'true'));
  assert(element.children.every((child) => !('tabindex' in child.attributes)));
});

test('reduced motion shows a static word and multiple instances retain their independent scroll positions', () => {
  const page = browser({ count: 2 });
  page.controller().update(.5);
  page.controller(1).update(1);
  page.reduce(true);
  for (let instance = 0; instance < 2; instance++) {
    assert.deepEqual(page.states(instance).map((word) => word.opacity), [1, 0, 0]);
    assert(page.states(instance).every((word) => word.transform === 'translate3d(0, 0.0000em, 0)'));
  }
  page.reduce(false);
  assert.equal(page.word(), 'DE DISEÑO');
  assert.equal(page.word(1), 'INDEPENDIENTE');
  assert.deepEqual(browser({ reduced: true }).states().map((word) => word.opacity), [1, 0, 0]);
});

test('out of range scroll, a single option, and empty data remain safe', () => {
  const page = browser();
  page.controller().update(10);
  assert.equal(page.word(), 'INDEPENDIENTE');
  page.controller().update(-1);
  assert.equal(page.word(), 'CREATIVA');
  page.controller().update(NaN);
  assert.deepEqual(page.states().map((word) => word.opacity), [1, 0, 0]);
  const single = browser({ words: ['CREATIVA'] });
  single.controller().update(1);
  assert.equal(single.states()[0].opacity, 1);
  assert.equal(single.word(), 'CREATIVA');
  assert.equal(browser({ words: [] }).controller(), null);
});

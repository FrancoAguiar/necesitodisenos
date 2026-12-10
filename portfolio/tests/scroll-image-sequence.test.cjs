const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, '../scroll-image-sequence.js'), 'utf8');
const FRAME_COUNT = 193;
const requestPath = (url) => url.split('?')[0];

function browser({ mobile = true, reduced = false, bitmap = true, brokenFrame = -1 } = {}) {
  const events = new Map();
  const rafs = new Map();
  const alive = new Set();
  const requests = [];
  const stats = { peakImages: 0, activeLoads: 0, peakLoads: 0, draws: 0, measurements: 0 };
  const rect = { width: 390, height: 844 };
  let id = 0;
  let timestamp = 0;
  const motion = { matches: reduced, addEventListener: (_, fn) => listen('motion', fn), removeEventListener() {} };
  const listen = (name, fn) => { const previous = events.get(name); events.set(name, previous ? event => { previous(event); fn(event); } : fn); };
  const canvas = { style: {}, width: 0, height: 0, getContext: () => ({
    drawImage(image) { assert(alive.has(image), 'must not draw a released frame'); stats.draws++; },
  }) };
  const title = { style: {} };
  const reel = { value: 0, update(value) { this.value = value; } };
  const descriptor = { style: {}, querySelector: () => ({}) };
  const pinned = { addEventListener: (name, fn) => listen('hero-' + name, fn), removeEventListener() {}, get offsetHeight() { return rect.height; }, getBoundingClientRect: () => {
    stats.measurements++;
    return rect;
  } };
  const root = {
    get offsetHeight() { return rect.height + 2400 + 1000; },
    getBoundingClientRect: () => ({ top: -window.scrollY }),
    querySelector: (selector) => ({ canvas, '.sequence__pinned': pinned, '.sequence__title': title, '.sequence__descriptor': descriptor, '[data-reel-runway]': { offsetHeight: 1000 } })[selector],
  };
  const document = { hidden: false, querySelector: () => root, addEventListener: listen, removeEventListener() {} };
  const register = (image) => {
    alive.add(image);
    stats.peakImages = Math.max(stats.peakImages, alive.size);
    return image;
  };
  const window = {
    scrollTo({ top }) { this.scrollY = top; events.get('scroll')?.(); },
    scrollY: 0, devicePixelRatio: 3, location: { protocol: 'http:' },
    WordReel: { get: () => reel },
    matchMedia: (query) => query.includes('reduced-motion') ? motion : { matches: mobile },
    addEventListener: listen, removeEventListener() {},
    requestAnimationFrame(fn) { rafs.set(++id, fn); return id; },
    cancelAnimationFrame(key) { rafs.delete(key); },
  };
  if (bitmap) window.createImageBitmap = async () => register({ width: mobile ? 2560 : 1920, height: mobile ? 1440 : 1080, close() { alive.delete(this); } });
  class Image {
    set src(url) {
      requests.push(url);
      setImmediate(() => {
        if (requestPath(url).endsWith(`frame_${String(brokenFrame).padStart(2, '0')}.jpg`)) this.onerror();
        else { register(this); this.onload(); }
      });
    }
    naturalWidth = mobile ? 2560 : 1920;
    naturalHeight = mobile ? 1440 : 1080;
    decode() { return Promise.resolve(); }
    removeAttribute() { alive.delete(this); }
  }
  const fetch = async (url) => {
    requests.push(url);
    stats.activeLoads++;
    stats.peakLoads = Math.max(stats.peakLoads, stats.activeLoads);
    await new Promise(setImmediate);
    stats.activeLoads--;
    return { ok: !requestPath(url).endsWith(`frame_${String(brokenFrame).padStart(2, '0')}.jpg`), status: 404, blob: async () => ({}) };
  };
  vm.runInNewContext(source, { window, document, Image, fetch,
    ResizeObserver: class { observe() {} disconnect() {} }, console: { warn() {} },
  });
  async function settle() {
    for (let step = 0; step < 300; step++) {
      const callbacks = [...rafs.values()];
      rafs.clear();
      timestamp += 1000 / 60;
      callbacks.forEach((fn) => fn(timestamp));
      await new Promise(setImmediate);
      if (!rafs.size && !stats.activeLoads) {
        await new Promise(setImmediate);
        if (!rafs.size && !stats.activeLoads) return;
      }
    }
    assert.fail('renderer must settle instead of running continuously');
  }
  return { window, document, canvas, title, descriptor, reel, rect, stats, requests, alive, rafs, motion, settle,
    emit: (name, event = {}) => events.get(name)?.(event),
    async scrollToFrame(frame) {
      window.scrollY = ((frame - 1) / (FRAME_COUNT - 1)) * 2400;
      events.get('scroll')();
      await settle();
    },
  };
}

test('mobile bounds downloads, decoded images and canvas pixels during flings and reverse scroll', async () => {
  const page = browser();
  await page.settle();
  assert.equal(page.requests.length, 6, 'initial load should not fetch the full sequence');
  assert(page.requests.every((url) => url.includes('/mobile/') && requestPath(url).endsWith('.jpg')));
  assert.equal(page.canvas.width, 780, 'render phone images at 2x density');
  assert.equal(page.canvas.height, 1688);
  assert(page.canvas.width * page.canvas.height <= 2402000);
  const measurements = page.stats.measurements;
  for (const frame of [45, FRAME_COUNT, 30, 100, 1]) await page.scrollToFrame(frame);
  assert.equal(page.stats.measurements, measurements, 'scroll should not trigger layout reads');
  assert(page.stats.peakLoads <= 2);
  assert(page.stats.peakImages <= 8);
  assert.equal(page.alive.size, 6);
  assert(page.stats.draws > 0);
  assert(page.requests.some((url) => requestPath(url).endsWith('/frame_193.jpg')), 'must reach the new last frame');
  assert(page.requests.every((url) => {
    const frame = Number(requestPath(url).match(/frame_(\d+)\.jpg$/)?.[1]);
    return frame >= 1 && frame <= FRAME_COUNT;
  }), 'must never request frame 0 or 194');
  assert.equal(page.rafs.size, 0);
  page.rect.width = 1200;
  page.rect.height = 900;
  page.emit('resize');
  await page.settle();
  assert(page.canvas.width * page.canvas.height <= 2402000, 'large coarse-pointer screens keep their pixel budget');
  assert(page.canvas.width * page.canvas.height >= 2398000, 'use the available resolution budget');
  page.emit('pagehide', { persisted: true });
  assert.equal(page.alive.size, 6, 'preserve frames for browser back/forward cache');
  page.emit('pagehide', { persisted: false });
  assert.equal(page.alive.size, 0, 'release decoded images on teardown');
});

test('brand appears from frame 94, exits quickly, then reveals the descriptor and reverses correctly', async () => {
  const page = browser();
  await page.settle();
  await page.scrollToFrame(93);
  assert.equal(page.canvas.style.opacity, '1.000');
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '0.000');
  await page.scrollToFrame(94);
  assert.equal(page.canvas.style.opacity, '1.000');
  await page.scrollToFrame(96);
  assert(Number(page.canvas.style.opacity) < 1);
  assert(Number(page.title.style.opacity) > 0);
  await page.scrollToFrame(134);
  assert.equal(page.title.style.opacity, '1.000');
  assert.equal(page.descriptor.style.opacity, '0.000');
  await page.scrollToFrame(157);
  assert.equal(page.title.style.opacity, '1.000');
  await page.scrollToFrame(158);
  assert(Number(page.title.style.opacity) > 0 && Number(page.title.style.opacity) < 1);
  assert.equal(page.descriptor.style.opacity, '0.000');
  await page.scrollToFrame(169);
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '0.000');
  await page.scrollToFrame(180);
  assert.equal(page.title.style.opacity, '0.000');
  assert(Number(page.descriptor.style.opacity) > 0 && Number(page.descriptor.style.opacity) < 1);
  await page.scrollToFrame(FRAME_COUNT);
  assert.equal(page.canvas.style.opacity, '0.000');
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '1.000');
  await page.scrollToFrame(150);
  assert.equal(page.title.style.opacity, '1.000');
  assert.equal(page.descriptor.style.opacity, '0.000');
  await page.scrollToFrame(1);
  assert.equal(page.canvas.style.opacity, '1.000');
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '0.000');
});

test('word reel uses a sticky tail after the last frame, reverses, and does not redraw completed images', async () => {
  const page = browser();
  await page.settle();
  await page.scrollToFrame(173);
  assert.equal(page.reel.value, 0);
  await page.scrollToFrame(FRAME_COUNT);
  assert.equal(page.reel.value, 0, 'start on CREATIVA after the image sequence ends');
  const measurements = page.stats.measurements;
  const draws = page.stats.draws;
  page.window.scrollY = 2400 + 500;
  page.emit('scroll');
  await page.settle();
  assert.equal(page.reel.value, .5, 'the middle stop belongs to the dedicated reel runway');
  assert.equal(page.canvas.style.opacity, '0.000');
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '1.000');
  page.window.scrollY = 2400 + 1000;
  page.emit('scroll');
  await page.settle();
  assert.equal(page.reel.value, 1);
  assert.equal(page.stats.draws, draws, 'word changes should not redraw a completed image sequence');
  assert.equal(page.stats.measurements, measurements, 'reel scroll should not force layout reads');
  assert.equal(page.rafs.size, 0);
  page.window.scrollY = 2400 + 500;
  page.emit('scroll');
  await page.settle();
  assert.equal(page.reel.value, .5);
  await page.scrollToFrame(FRAME_COUNT);
  assert.equal(page.reel.value, 0);
});

test('rotation, hidden tabs and image decoding fallback remain functional', async () => {
  const page = browser({ bitmap: false });
  await page.settle();
  page.rect.width = 844;
  page.rect.height = 390;
  page.emit('resize');
  await page.settle();
  assert.equal(page.canvas.width, 1688);
  assert.equal(page.canvas.height, 780);
  page.document.hidden = true;
  page.emit('visibilitychange');
  page.window.scrollY = 2400;
  page.emit('scroll');
  assert.equal(page.rafs.size, 0);
  page.document.hidden = false;
  page.emit('visibilitychange');
  await page.settle();
  assert.equal(page.title.style.opacity, '0.000');
  assert.equal(page.descriptor.style.opacity, '1.000');
  assert(page.stats.peakImages <= 8);
});

test('reduced motion loads a single still; desktop uses its own image profile', async () => {
  const still = browser({ reduced: true });
  await still.settle();
  assert.equal(still.requests.length, 1);
  assert.equal(still.canvas.style.opacity, '0.250');
  assert.equal(still.title.style.opacity, '1.000');
  assert.equal(still.descriptor.style.opacity, '1.000');
  still.motion.matches = false;
  still.emit('motion');
  await still.scrollToFrame(FRAME_COUNT);
  assert.equal(still.title.style.opacity, '0.000');
  assert.equal(still.descriptor.style.opacity, '1.000');
  still.motion.matches = true;
  still.emit('motion');
  await still.settle();
  assert.equal(still.title.style.opacity, '1.000');
  assert.equal(still.descriptor.style.opacity, '1.000');
  const desktop = browser({ mobile: false });
  await desktop.settle();
  assert.equal(desktop.requests.length, 20);
  assert(desktop.requests.every((url) => url.includes('/desktop/')));
});

test('a missing frame does not stall the loader or cause an infinite retry', async () => {
  const page = browser({ brokenFrame: 5 });
  await page.settle();
  await page.scrollToFrame(FRAME_COUNT);
  assert.equal(page.canvas.style.opacity, '0.000');
  assert.equal(page.requests.filter((url) => requestPath(url).endsWith('/frame_05.jpg')).length, 2);
});


test('clicking frames 1–10 scrolls to frame 30 and later frames retain manual control', async () => {
  for (const mobile of [true, false]) {
    const page = browser({ mobile }); await page.settle();
    await page.scrollToFrame(10);
    page.emit('hero-click', { button: 0, target: { closest: () => null } });
    await page.settle();
    assert(Math.abs(page.window.scrollY - 2400 * 29 / 192) < .001);
    assert.equal(page.rafs.size, 0);
    await page.scrollToFrame(11);
    const y = page.window.scrollY;
    page.emit('hero-click', { button: 0, target: { closest: () => null } });
    await page.settle(); assert.equal(page.window.scrollY, y);
  }
});

test('manual input cancels the click advance; controls and reduced motion do not start it', async () => {
  for (const input of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    const page = browser(); await page.settle();
    page.emit('hero-click', { button: 0, target: { closest: () => null } });
    page.emit(input); await page.settle(); assert.equal(page.window.scrollY, 0);
  }
  const reduced = browser({ reduced: true }); await reduced.settle();
  reduced.emit('hero-click', { button: 0, target: { closest: () => null } });
  await reduced.settle(); assert.equal(reduced.window.scrollY, 0);
  const page = browser(); await page.settle();
  page.emit('hero-click', { button: 0, target: { closest: () => ({}) } });
  await page.settle(); assert.equal(page.window.scrollY, 0);
});

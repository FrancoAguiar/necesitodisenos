(() => {
  'use strict';

  const sequenceConfig = {
    frameCount: 193,
    outroStartFrame: 94,
    titleFadeOutStartFrame: 157,
    titleFadeOutEndFrame: 169,
    descriptorStartFrame: 173,
    smoothingMs: 75,
    maxDevicePixelRatio: 2,
    mobileDevicePixelRatio: 2,
    mobileMaxCanvasPixels: 2400000,
    mobileCacheSize: 6,
    desktopCacheSize: 20,
    concurrentLoads: 2,
    imagePath: (frameNumber, mobile) =>
      `./frames/${mobile ? 'mobile' : 'desktop'}/frame_${String(frameNumber).padStart(2, '0')}.jpg?v=${mobile ? 'mobile-hq-1' : '193-1'}`,
  };

  const root = document.querySelector('[data-image-sequence]');
  const canvas = root?.querySelector('canvas');
  const pinned = root?.querySelector('.sequence__pinned');
  const title = root?.querySelector('.sequence__title');
  const descriptor = root?.querySelector('.sequence__descriptor');
  const reel = window.WordReel?.get(descriptor?.querySelector('[data-word-reel]'));
  const reelRunway = root?.querySelector('[data-reel-runway]');
  if (!root || !canvas || !pinned || !title) return;

  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return;

  // Coarse pointers also cover phones in landscape and tablets.
  const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cacheLimit = mobile ? sequenceConfig.mobileCacheSize : sequenceConfig.desktopCacheSize;
  const frames = new Map();
  const pending = new Set();
  const failed = new Set();
  let currentFrame = 0;
  let targetFrame = 0;
  let reelProgress = 0;
  let targetReelProgress = 0;
  let reelStart = 0;
  let reelDistance = 1;
  let direction = 1;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let sequenceTop = 0;
  let scrollRunway = 1;
  let geometryDirty = true;
  let scrollDirty = true;
  let needsDraw = true;
  let lastLower = null;
  let lastUpper = null;
  let lastBlend = -1;
  let lastImageOpacity = '';
  let lastTitleOpacity = '';
  let lastTitleOffset = '';
  let lastDescriptorOpacity = '';
  let lastDescriptorOffset = '';
  let lastRenderTime = 0;
  let animationId = 0;
  let destroyed = false;
  let autoScroll = null;

  const clamp = (value) => Math.min(1, Math.max(0, value));
  const smoothstep = (value) => {
    const progress = clamp(value);
    return progress * progress * (3 - 2 * progress);
  };

  function releaseFrame(image) {
    if (typeof image.close === 'function') image.close();
    else image.removeAttribute('src');
  }

  async function loadDecodedFrame(index) {
    const source = sequenceConfig.imagePath(index + 1, mobile);
    if ('createImageBitmap' in window && window.location.protocol !== 'file:') {
      try {
        const response = await fetch(source);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await window.createImageBitmap(await response.blob());
      } catch {
        // Image.decode also supports file:// previews and older Safari builds.
      }
    }

    const image = new Image();
    image.decoding = 'async';
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = source;
    });
    if (typeof image.decode === 'function') await image.decode();
    return image;
  }

  function wantedFrames() {
    if (reducedMotion.matches) return [0];
    const wanted = [];
    const add = (index) => {
      if (index >= 0 && index < sequenceConfig.frameCount && !wanted.includes(index)) wanted.push(index);
    };
    // A fling prioritizes its destination over obsolete background requests.
    add(Math.floor(targetFrame));
    add(Math.ceil(targetFrame));
    add(Math.floor(currentFrame));
    add(Math.ceil(currentFrame));
    for (let distance = 1; wanted.length < cacheLimit; distance += 1) {
      const center = Math.round(targetFrame);
      add(center + distance * direction);
      add(center - distance * direction);
      if (distance >= sequenceConfig.frameCount) break;
    }
    return wanted.slice(0, cacheLimit);
  }

  function trimCache(wanted) {
    const priority = (index) => {
      const rank = wanted.indexOf(index);
      return rank === -1 ? cacheLimit + Math.abs(index - targetFrame) : rank;
    };
    const leastUseful = [...frames.keys()].sort((a, b) => priority(b) - priority(a));
    while (frames.size > cacheLimit) {
      const index = leastUseful.shift();
      releaseFrame(frames.get(index));
      frames.delete(index);
    }
  }

  function preloadNearbyFrames() {
    const wanted = wantedFrames();
    trimCache(wanted);
    for (const index of wanted) {
      if (pending.size >= sequenceConfig.concurrentLoads) break;
      if (frames.has(index) || pending.has(index) || failed.has(index)) continue;
      pending.add(index);
      loadDecodedFrame(index).then((image) => {
        if (destroyed) releaseFrame(image);
        else {
          frames.set(index, image);
          trimCache(wantedFrames());
          requestRender();
        }
      }).catch(() => {
        failed.add(index);
        console.warn(`No se pudo cargar el frame ${index + 1}.`);
      }).finally(() => {
        pending.delete(index);
        if (!destroyed) preloadNearbyFrames();
      });
    }
  }

  function getClosestLoadedFrame(index) {
    if (frames.has(index)) return frames.get(index);
    let closest = null;
    let distance = Infinity;
    for (const [loadedIndex, image] of frames) {
      const candidateDistance = Math.abs(loadedIndex - index);
      if (candidateDistance < distance) {
        distance = candidateDistance;
        closest = image;
      }
    }
    return closest;
  }

  function drawFrame(image, opacity = 1) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    // Crop at the source: avoid scaling a wide, mostly offscreen image on phones.
    const scale = Math.max(canvasWidth / width, canvasHeight / height);
    const sourceWidth = canvasWidth / scale;
    const sourceHeight = canvasHeight / scale;
    context.globalAlpha = opacity;
    context.drawImage(image, (width - sourceWidth) / 2, (height - sourceHeight) / 2,
      sourceWidth, sourceHeight, 0, 0, canvasWidth, canvasHeight);
  }

  function measure() {
    geometryDirty = false;
    const rect = pinned.getBoundingClientRect();
    sequenceTop = root.getBoundingClientRect().top + window.scrollY;
    const reelHeight = reelRunway?.offsetHeight || 0;
    scrollRunway = Math.max(1, root.offsetHeight - pinned.offsetHeight - reelHeight);
    // Keep the image sequence's timing; the word reel gets its own sticky tail.
    reelStart = scrollRunway;
    reelDistance = Math.max(1, reelHeight);
    let dpr = Math.min(window.devicePixelRatio || 1,
      mobile ? sequenceConfig.mobileDevicePixelRatio : sequenceConfig.maxDevicePixelRatio);
    if (mobile) {
      dpr = Math.min(dpr, Math.sqrt(sequenceConfig.mobileMaxCanvasPixels / Math.max(1, rect.width * rect.height)));
    }
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (width !== canvasWidth || height !== canvasHeight) {
      canvasWidth = canvas.width = width;
      canvasHeight = canvas.height = height;
      needsDraw = true;
    }
    scrollDirty = true;
  }

  function renderOutro() {
    const outroStart = sequenceConfig.outroStartFrame - 1;
    const duration = Math.max(1, sequenceConfig.frameCount - 1 - outroStart);
    const progress = clamp((currentFrame - outroStart) / duration);
    const frameNumber = currentFrame + 1;
    const titleExit = smoothstep((frameNumber - sequenceConfig.titleFadeOutStartFrame)
      / (sequenceConfig.titleFadeOutEndFrame - sequenceConfig.titleFadeOutStartFrame));
    const titleOpacity = reducedMotion.matches ? 1 : smoothstep(progress / 0.4) * (1 - titleExit);
    const descriptorOpacity = reducedMotion.matches ? 1 : smoothstep(
      (frameNumber - sequenceConfig.descriptorStartFrame)
      / (sequenceConfig.frameCount - sequenceConfig.descriptorStartFrame));
    const imageValue = (reducedMotion.matches ? 0.25 : 1 - smoothstep(progress)).toFixed(3);
    const titleValue = titleOpacity.toFixed(3);
    const offsetValue = `translate3d(0, ${((1 - titleOpacity) * 28).toFixed(2)}px, 0)`;
    // Only update the affected elements, and only when their values change.
    if (imageValue !== lastImageOpacity) canvas.style.opacity = lastImageOpacity = imageValue;
    if (titleValue !== lastTitleOpacity) title.style.opacity = lastTitleOpacity = titleValue;
    if (offsetValue !== lastTitleOffset) title.style.transform = lastTitleOffset = offsetValue;
    if (descriptor) {
      const descriptorValue = descriptorOpacity.toFixed(3);
      const descriptorOffset = `translate3d(0, ${((1 - descriptorOpacity) * 12).toFixed(2)}px, 0)`;
      if (descriptorValue !== lastDescriptorOpacity) descriptor.style.opacity = lastDescriptorOpacity = descriptorValue;
      if (descriptorOffset !== lastDescriptorOffset) descriptor.style.transform = lastDescriptorOffset = descriptorOffset;
      reel?.update(reelProgress);
    }
  }

  function render(timestamp) {
    animationId = 0;
    if (destroyed || document.hidden) return;
    if (geometryDirty) measure();
    if (autoScroll) {
      if (autoScroll.started === null) autoScroll.started = timestamp;
      const progress = clamp((timestamp - autoScroll.started) / 1200);
      window.scrollTo({ top: autoScroll.from + (autoScroll.to - autoScroll.from) * smoothstep(progress), behavior: 'instant' });
      scrollDirty = true;
      if (progress === 1) autoScroll = null;
    }
    if (scrollDirty) {
      scrollDirty = false;
      const scrollOffset = window.scrollY - sequenceTop;
      const nextFrame = reducedMotion.matches ? 0
        : clamp(scrollOffset / scrollRunway) * (sequenceConfig.frameCount - 1);
      if (nextFrame !== targetFrame) direction = nextFrame > targetFrame ? 1 : -1;
      targetFrame = nextFrame;
      targetReelProgress = reel ? clamp((scrollOffset - reelStart) / reelDistance) : 0;
    }

    const elapsed = lastRenderTime ? Math.min(64, timestamp - lastRenderTime) : 1000 / 60;
    lastRenderTime = timestamp;
    if (reducedMotion.matches) {
      currentFrame = targetFrame;
      reelProgress = targetReelProgress;
    } else {
      const smoothing = 1 - Math.exp(-elapsed / sequenceConfig.smoothingMs);
      currentFrame += (targetFrame - currentFrame) * smoothing;
      reelProgress += (targetReelProgress - reelProgress) * smoothing;
    }
    if (Math.abs(targetFrame - currentFrame) < 0.01) currentFrame = targetFrame;
    if (Math.abs(targetReelProgress - reelProgress) < .0001) reelProgress = targetReelProgress;

    const lowerIndex = Math.floor(currentFrame);
    const lower = getClosestLoadedFrame(lowerIndex);
    const upper = getClosestLoadedFrame(Math.min(lowerIndex + 1, sequenceConfig.frameCount - 1));
    // Keep fractional blending while skipping visually identical tail renders.
    const blend = Math.round((currentFrame - lowerIndex) * 32) / 32;
    if (lower && (needsDraw || lower !== lastLower || upper !== lastUpper || blend !== lastBlend)) {
      drawFrame(lower);
      if (blend > 0 && upper && upper !== lower) drawFrame(upper, blend);
      context.globalAlpha = 1;
      lastLower = lower;
      lastUpper = upper;
      lastBlend = blend;
      needsDraw = false;
    }
    renderOutro();
    preloadNearbyFrames();

    if (autoScroll || currentFrame !== targetFrame || reelProgress !== targetReelProgress) requestRender();
    else lastRenderTime = 0;
  }

  function requestRender() {
    if (!animationId && !destroyed && !document.hidden) animationId = window.requestAnimationFrame(render);
  }

  function onScroll() {
    // No layout reads or image decoding in the native scroll handler.
    scrollDirty = true;
    requestRender();
  }

  function onResize() {
    autoScroll = null;
    geometryDirty = true;
    requestRender();
  }

  function onVisibilityChange() {
    if (document.hidden) {
      autoScroll = null;
      window.cancelAnimationFrame(animationId);
      animationId = 0;
      lastRenderTime = 0;
    } else onResize();
  }

  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(pinned);
  resizeObserver.observe(root);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  reducedMotion.addEventListener('change', onScroll);
  document.addEventListener('visibilitychange', onVisibilityChange);
  function cancelAutoScroll() { autoScroll = null; }
  function advanceIntro(event) {
    if (reducedMotion.matches || document.hidden || event.defaultPrevented || event.button !== 0
      || event.target.closest('a,button,input,select,textarea')) return;
    if (geometryDirty) measure();
    const position = (window.scrollY - sequenceTop) / scrollRunway * (sequenceConfig.frameCount - 1);
    if (position < 0 || position >= 10 || currentFrame >= 10 || autoScroll) return;
    autoScroll = { from: window.scrollY, to: sequenceTop + scrollRunway * 29 / (sequenceConfig.frameCount - 1), started: null };
    requestRender();
  }
  pinned.addEventListener('click', advanceIntro);
  window.addEventListener('wheel', cancelAutoScroll, { passive: true });
  window.addEventListener('touchstart', cancelAutoScroll, { passive: true });
  window.addEventListener('pointerdown', cancelAutoScroll, { passive: true });
  window.addEventListener('keydown', cancelAutoScroll);
  reducedMotion.addEventListener('change', cancelAutoScroll);
  requestRender();

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    destroyed = true;
    autoScroll = null;
    pinned.removeEventListener('click', advanceIntro);
    window.removeEventListener('wheel', cancelAutoScroll);
    window.removeEventListener('touchstart', cancelAutoScroll);
    window.removeEventListener('pointerdown', cancelAutoScroll);
    window.removeEventListener('keydown', cancelAutoScroll);
    reducedMotion.removeEventListener('change', cancelAutoScroll);
    window.cancelAnimationFrame(animationId);
    resizeObserver.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    reducedMotion.removeEventListener('change', onScroll);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    frames.forEach(releaseFrame);
    frames.clear();
  });
})();

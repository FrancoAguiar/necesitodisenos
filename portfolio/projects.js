(() => {
  'use strict';
  const grid = document.querySelector('[data-project-grid]');
  const view = document.querySelector('.project-view');
  if (!grid || !view) return;
  const projects = [...(window.NDProjects || [])].sort((a, b) => a.order - b.order);
  const bySlug = new Map(projects.map(project => [project.slug, project]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const content = view.querySelector('[data-case-content]');
  const crumb = view.querySelector('#case-crumb');
  const cursor = document.querySelector('.project-cursor');
  const originalTitle = document.title;
  let activeSlug = null;
  let generation = 0;
  let transition;
  let reveals;
  let videos;
  let savedOverflow;
  let savedGutter;
  let returnY = 0;
  let returnSlug = '';
  let returnHash = '#projects';
  let saveTimer;
  let afterCaseClose;
  let cursorFrame = 0;
  let cursorX = 0;
  let cursorY = 0;

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const href = project => `#/work/${project.slug}`;
  function cardLogo(project) {
    const config = project.cardLogo || {};
    const logo = make('span', 'project-card__logo');
    logo.setAttribute('aria-hidden', 'true');
    if (config.width) logo.style.setProperty('--logo-width', config.width);
    const variant = config.variant || 'logo';
    if (window.NDMarks?.[project.slug]?.[variant] && window.NDCaseBlocks) {
      logo.append(window.NDCaseBlocks.mark(project, variant));
    } else {
      const wordmark = make('span', `project-card__wordmark project-card__wordmark--${config.style || 'name'}`);
      (config.lines || [project.name]).forEach(line => wordmark.append(make('span', '', line)));
      if (config.caption) wordmark.append(make('small', '', config.caption));
      logo.append(wordmark);
    }
    return logo;
  }
  function image(item, eager = false) {
    const picture = make('picture');
    if (item.mobile) {
      const source = make('source');
      source.media = '(max-width: 767px)';
      source.srcset = item.mobile;
      picture.append(source);
    }
    const img = make('img', item.fit === 'contain' ? 'is-contain' : '');
    Object.assign(img, { src: item.src, alt: item.alt || '', width: item.width || 1600, height: item.height || 900, loading: eager ? 'eager' : 'lazy', decoding: 'async' });
    if (item.position) picture.style.setProperty('--image-position', item.position);
    picture.append(img);
    return picture;
  }
  function video(item, cover = false) {
    const element = make('video', item.fit === 'contain' ? 'is-contain' : '');
    element.src = item.src;
    element.preload = 'none';
    element.playsInline = true;
    element.controls = !cover;
    element.muted = cover;
    element.loop = cover;
    element.width = item.width || 1600;
    element.height = item.height || 900;
    if (item.poster) element.poster = item.poster;
    element.setAttribute('aria-label', item.alt || 'Video del proyecto');
    if (cover) element.dataset.coverVideo = '';
    return element;
  }
  function observeReveals(elements, root = null) {
    if (reduced.matches || !('IntersectionObserver' in window)) return null;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      });
    }, { root, threshold: .04 });
    elements.forEach(element => { element.classList.add('pending'); observer.observe(element); });
    return observer;
  }
  function hideCursor() {
    cancelAnimationFrame(cursorFrame);
    cursorFrame = 0;
    cursor.hidden = true;
    grid.querySelectorAll('.has-cursor').forEach(card => card.classList.remove('has-cursor'));
  }
  projects.forEach((project, index) => {
    const card = make('a', 'project-card');
    card.href = href(project);
    card.dataset.project = project.slug;
    card.setAttribute('aria-label', `Ver ${project.name}`);
    card.style.setProperty('--entry-delay', `${index * 120}ms`);
    const frame = make('span', 'project-card__image');
    const arrow = make('span', 'project-card__arrow');
    arrow.setAttribute('aria-hidden', 'true');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M6 18 18 6M6 6h12v12');
    icon.append(path); arrow.append(icon);
    frame.append(cardLogo(project), arrow);
    card.append(frame, make('h3', '', project.name));
    grid.append(card);
    card.addEventListener('pointermove', event => {
      if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
      cursorX = event.clientX;
      cursorY = event.clientY;
      cursor.hidden = false;
      card.classList.add('has-cursor');
      if (!cursorFrame) cursorFrame = requestAnimationFrame(() => {
        cursorFrame = 0;
        cursor.style.transform = `translate(${cursorX}px,${cursorY}px)`;
      });
    });
    card.addEventListener('pointerleave', () => { card.classList.remove('has-cursor'); hideCursor(); });
    card.addEventListener('blur', hideCursor);
  });
  const galleryReveals = observeReveals([...grid.children]);

  function mediaRow(row) {
    const layout = ['pair', 'trio'].includes(row.layout) ? row.layout : 'full';
    const section = make('section', `case-media case-media--${layout} case-reveal${row.seamless ? ' case-media--continuous' : ''}`);
    section.setAttribute('aria-label', 'Galería del proyecto');
    for (const item of row.items || []) {
      const figure = make('figure');
      const frame = make('div', 'case-media__frame');
      if (item.fit === 'natural') frame.style.aspectRatio = `${item.width} / ${item.height}`;
      frame.append(item.type === 'video' ? video(item) : image(item));
      figure.append(frame);
      if (item.caption) figure.append(make('figcaption', '', item.caption));
      section.append(figure);
    }
    return section;
  }
  function editorial(block, project) {
    const native = window.NDCaseBlocks?.render(block, project);
    if (native) return native;
    if (block.type === 'media') return mediaRow(block);
    if (block.type === 'prototype') {
      const section = make('section', 'case-prototype case-reveal');
      const heading = make('div', 'native-heading');
      const title = make('div');
      title.append(make('p', 'case-eyebrow', '(Prototipo interactivo)'), make('h3', '', block.title));
      heading.append(title);
      const actions = make('div', 'case-prototype__actions');
      const action = make('button', 'case-prototype__load', 'Cargar prototipo de Figma ↗');
      action.type = 'button';
      const fallback = make('a', 'case-prototype__link', 'Abrir en Figma ↗');
      fallback.href = block.url; fallback.target = '_blank'; fallback.rel = 'noopener noreferrer';
      action.addEventListener('click', () => {
        const frame = make('iframe', 'case-prototype__frame');
        frame.src = block.embedUrl;
        frame.title = 'Prototipo de ' + (bySlug.get(activeSlug)?.name || 'diseño');
        frame.loading = 'lazy'; frame.allowFullscreen = true;
        frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
        action.replaceWith(frame);
      }, { once: true });
      actions.append(action, fallback);
      section.append(heading, actions);
      return section;
    }
    if (block.type === 'quote') return make('blockquote', 'case-quote case-reveal', block.text);
    const section = make('section', 'case-text case-reveal');
    if (block.background) section.style.backgroundColor = block.background;
    if (block.foreground) section.style.color = block.foreground;
    const heading = make('div');
    heading.append(make('p', 'case-eyebrow', block.eyebrow || 'El proyecto'), make('h3', '', block.title || ''));
    section.append(heading, make('p', '', block.text || ''));
    return section;
  }
  function renderProject(project) {
    const fragment = document.createDocumentFragment();
    const hero = make('section', 'case-hero');
    const heroMedia = make('div', 'case-hero__media');
    const heroImage = project.hero || project.cover;
    if (heroImage.position) heroMedia.style.setProperty('--image-position', heroImage.position);
    heroMedia.append(image(heroImage, true));
    if (project.coverVideo) {
      const clip = video({ poster: project.cover.src, ...project.coverVideo }, true);
      const button = make('button', 'case-play', 'Reproducir video');
      button.type = 'button';
      button.addEventListener('click', () => {
        if (clip.paused) clip.play().catch(() => { button.textContent = 'Reproducir video'; });
        else clip.pause();
      });
      clip.addEventListener('play', () => { button.textContent = 'Pausar video'; });
      clip.addEventListener('pause', () => { button.textContent = 'Reproducir video'; });
      heroMedia.append(clip);
      hero.append(button);
    }
    const heroCopy = make('div', 'case-hero__copy');
    const title = make('h2', 'case-title', project.name);
    title.id = 'case-title';
    heroCopy.append(make('p', 'case-eyebrow', 'Necesito Diseños® / Selected work'), title);
    const meta = make('div', 'case-meta');
    for (const [label, value] of [[project.clientLabel || 'Cliente', project.client], ['Disciplina', project.category], ['Año', project.year], ['Proyecto', `${String(projects.indexOf(project) + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}`]]) {
      const dl = make('dl'); dl.append(make('dt', '', label), make('dd', '', value || '—')); meta.append(dl);
    }
    heroCopy.append(meta); hero.append(heroMedia, heroCopy); fragment.append(hero);
    const intro = make('section', 'case-intro case-reveal');
    const heading = make('div');
    heading.append(make('p', 'case-eyebrow', '(Acerca del proyecto)'), make('h3', '', project.introTitle || project.name));
    const description = make('div', 'case-intro__description');
    const services = make('ul', 'case-services');
    (project.services || []).forEach(service => services.append(make('li', '', service)));
    description.append(make('p', '', project.description), services);
    if (project.source?.url) {
      const source = make('a', 'case-source', 'Ver proyecto en Behance ↗');
      source.href = project.source.url; source.target = '_blank'; source.rel = 'noopener noreferrer';
      description.append(source);
    }
    intro.append(heading, description); fragment.append(intro);
    let applications;
    let pieceCount;
    let count = 0;
    const appendBlock = block => {
      if (block.type !== 'media') {
        applications = null;
        fragment.append(editorial(block, project));
        return;
      }
      if (!applications) {
        applications = make('section', 'case-applications');
        applications.setAttribute('aria-label', 'Piezas del proyecto');
        const heading = make('div', 'native-heading case-reveal');
        const title = make('div');
        title.append(make('p', 'case-eyebrow', '(Piezas del proyecto)'), make('h3', '', 'En contexto.'));
        pieceCount = make('p', 'case-eyebrow');
        heading.append(title, pieceCount);
        applications.append(heading);
        fragment.append(applications);
        count = 0;
      }
      count += (block.items || []).length;
      pieceCount.textContent = `${String(count).padStart(2, '0')} ${count === 1 ? 'pieza' : 'piezas'}`;
      applications.append(mediaRow(block));
    };
    (project.blocks || []).forEach(appendBlock);
    (project.gallery || []).forEach(row => appendBlock({ ...row, type: 'media' }));
    const footer = make('footer', 'case-footer');
    const navigation = make('nav', 'case-pagination');
    navigation.setAttribute('aria-label', 'Navegación entre proyectos');
    const close = make('button', 'case-return', '← Volver a proyectos');
    close.type = 'button'; close.dataset.caseClose = '';
    navigation.append(close);
    if (projects.length > 1) {
      const nextProject = projects[(projects.indexOf(project) + 1) % projects.length];
      const next = make('a', 'case-next');
      next.href = href(nextProject);
      next.setAttribute('aria-label', `Ver siguiente proyecto: ${nextProject.name}`);
      const arrow = make('span', 'case-next__arrow', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      next.append(make('span', 'case-next__label', 'Siguiente proyecto'), make('span', 'case-next__name', nextProject.name), arrow);
      navigation.append(next);
    }
    const contact = make('a', 'case-footer__contact', 'necesitodisenos@gmail.com');
    contact.href = 'mailto:necesitodisenos@gmail.com';
    footer.append(navigation, contact); fragment.append(footer);
    content.style.setProperty('--case-bg', project.background || '#101010');
    content.style.setProperty('--case-fg', project.foreground || '#f0efe9');
    content.replaceChildren(fragment);
  }
  function releaseCase() {
    clearTimeout(saveTimer);
    reveals?.disconnect(); videos?.disconnect();
    view.querySelectorAll('video').forEach(clip => clip.pause());
    content.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }
  function setupCaseMedia() {
    reveals = observeReveals([...content.querySelectorAll('.case-reveal')], view);
    if ('IntersectionObserver' in window) {
      videos = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) target.pause();
        else if (target.hasAttribute('data-cover-video') && !reduced.matches) target.play().catch(() => {});
      }), { root: view, threshold: .1 });
      view.querySelectorAll('video').forEach(clip => videos.observe(clip));
    }
  }
  function rememberCase() {
    clearTimeout(saveTimer);
    if (activeSlug && history.state?.ndWork?.slug === activeSlug) {
      history.replaceState({ ...history.state, ndWork: { ...history.state.ndWork, scroll: view.scrollTop } }, '');
    }
  }
  function navigate(project) {
    if (project.slug === activeSlug) return;
    rememberCase(); hideCursor();
    let routeState;
    if (!view.open) {
      returnY = window.scrollY;
      returnSlug = project.slug;
      returnHash = location.hash || '#projects';
      history.replaceState({ ...history.state, ndGallery: { y: returnY, slug: returnSlug } }, '');
      routeState = { slug: project.slug, fromGallery: true, depth: 1, returnY, returnSlug, returnHash, scroll: 0 };
    } else {
      routeState = { ...history.state?.ndWork, slug: project.slug, depth: (history.state?.ndWork?.depth || 0) + 1, scroll: 0 };
    }
    history.pushState({ ndWork: routeState }, '', href(project));
    route();
  }
  function showProject(project) {
    ++generation;
    transition?.cancel();
    const wasOpen = view.open;
    releaseCase(); renderProject(project);
    activeSlug = project.slug;
    document.title = `${project.name} — Necesito Diseños®`;
    crumb.textContent = `Proyectos / ${project.name}`;
    if (!wasOpen) {
      const state = history.state?.ndWork;
      returnY = state?.returnY ?? window.scrollY;
      returnSlug = state?.returnSlug || project.slug;
      returnHash = state?.returnHash || '#projects';
      savedOverflow = document.documentElement.style.overflow;
      savedGutter = document.documentElement.style.scrollbarGutter;
      document.documentElement.style.scrollbarGutter = 'stable';
      document.documentElement.style.overflow = 'hidden';
      history.scrollRestoration = 'manual';
      view.showModal();
    }
    view.scrollTop = history.state?.ndWork?.scroll || 0;
    setupCaseMedia();
    view.querySelector('.case-close').focus({ preventScroll: true });
    if (!reduced.matches) {
      transition = (wasOpen ? content : view).animate(wasOpen
        ? [{ opacity: 0, transform: 'translateY(3vw)' }, { opacity: 1, transform: 'none' }]
        : [{ clipPath: 'inset(100% 0 0)' }, { clipPath: 'inset(0)' }],
      { duration: wasOpen ? 700 : 750, easing: wasOpen ? 'cubic-bezier(.23,1,.32,1)' : 'cubic-bezier(.65,0,.35,1)' });
      animateCaseIntro();
      transition.finished.catch(() => {});
    }
  }
  function animateCaseIntro() {
    const media = content.querySelector('.case-hero__media');
    const copy = content.querySelector('.case-hero__copy');
    const easing = 'cubic-bezier(.23,1,.32,1)';
    media?.animate([{ transform: 'scale(1.055)' }, { transform: 'scale(1)' }], { duration: 1400, easing });
    copy?.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 750, delay: 180, easing, fill: 'backwards' });
  }
  async function hideProject() {
    if (!view.open) return;
    const token = ++generation;
    transition?.cancel(); releaseCase(); hideCursor();
    activeSlug = null;
    document.title = originalTitle;
    if (!reduced.matches) {
      transition = view.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(100% 0 0)' }], { duration: 750, easing: 'cubic-bezier(.65,0,.35,1)' });
      await transition.finished.catch(() => {});
    }
    if (token !== generation) return;
    const galleryState = history.state?.ndGallery;
    const y = galleryState?.y ?? returnY;
    const card = [...grid.children].find(card => card.dataset.project === (galleryState?.slug || returnSlug));
    const restoreGallery = () => {
      if (view.open || token !== generation) return;
      window.scrollTo({ top: y, behavior: 'instant' });
      (card || document.getElementById('projects-title')).focus({ preventScroll: true });
    };
    afterCaseClose = restoreGallery;
    view.close(); content.replaceChildren();
    document.documentElement.style.overflow = savedOverflow;
    document.documentElement.style.scrollbarGutter = savedGutter;
    restoreGallery();
    // Hash navigation can restore its own focus after popstate; finish after that step.
    requestAnimationFrame(() => { if (!view.open && token === generation) restoreGallery(); });
  }
  function closeProject() {
    rememberCase();
    const state = history.state?.ndWork;
    if (state?.fromGallery && state.depth > 0) history.go(-state.depth);
    else {
      returnY = document.getElementById('projects').offsetTop;
      history.replaceState({ ndGallery: { y: returnY, slug: returnSlug } }, '', returnHash);
      hideProject();
    }
  }
  function route() {
    const slug = location.hash.match(/^#\/work\/([a-z0-9-]+)$/)?.[1];
    if (!slug) { hideProject(); return; }
    if (slug === activeSlug) return;
    const project = bySlug.get(slug);
    if (project) showProject(project);
    else {
      // Unknown or removed projects resolve to the real gallery, never an empty overlay.
      history.replaceState(null, '', '#projects');
      if (view.open) { returnY = document.getElementById('projects').offsetTop; hideProject(); }
      else document.getElementById('projects').scrollIntoView();
    }
  }
  document.addEventListener('click', event => {
    const close = event.target.closest('[data-case-close]');
    if (close && view.open) { event.preventDefault(); closeProject(); return; }
    const link = event.target.closest('a[href^="#/work/"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const project = bySlug.get(link.hash.split('/').pop());
    if (project) { event.preventDefault(); navigate(project); }
  });
  view.addEventListener('cancel', event => { event.preventDefault(); closeProject(); });
  view.addEventListener('wheel', event => event.stopPropagation(), { passive: true });
  view.addEventListener('scroll', () => { clearTimeout(saveTimer); saveTimer = setTimeout(rememberCase, 120); }, { passive: true });
  view.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = [...view.querySelectorAll('a[href], button, video[controls]')];
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
      event.preventDefault(); (event.shiftKey ? last : first)?.focus();
    }
  });
  addEventListener('popstate', route);
  addEventListener('hashchange', route);
  // Opt out of native history scrolling only during project navigation.
  view.addEventListener('close', () => {
    const restore = afterCaseClose;
    afterCaseClose = null;
    // Native dialog and hash focus restoration finish in separate browser tasks.
    requestAnimationFrame(() => {
      if (view.open) return;
      restore?.();
      history.scrollRestoration = 'auto';
    });
  });
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    hideCursor(); transition?.finish();
    galleryReveals?.disconnect(); reveals?.disconnect();
    document.querySelectorAll('.project-card,.case-reveal').forEach(element => element.classList.add('revealed'));
    view.querySelectorAll('video').forEach(clip => clip.pause());
    content.getAnimations({ subtree: true }).forEach(animation => animation.finish());
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hideCursor(); view.querySelectorAll('video').forEach(clip => clip.pause()); }
  });
  fine.addEventListener('change', hideCursor);
  addEventListener('scroll', hideCursor, { passive: true });
  addEventListener('pagehide', () => { rememberCase(); releaseCase(); hideCursor(); });
  route();
})();

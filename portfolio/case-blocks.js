(() => {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';
  let uid = 0;
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
  const button = (label, fn, cls = 'native-button') => { const el = make('button', cls, label); el.type = 'button'; if (fn) el.addEventListener('click', fn); return el; };
  const svgNode = (tag, attrs) => { const el = document.createElementNS(SVG, tag); Object.entries(attrs || {}).forEach(([key, value]) => el.setAttribute(key, value)); return el; };
  const foreground = hex => {
    const rgb = hex.replace('#', '').match(/../g).map(c => parseInt(c, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .179 ? '#171715' : '#ffffff';
  };
  function mark(project, variant = 'logo') {
    const data = window.NDMarks?.[project.slug]?.[variant];
    if (!data) return make('span', 'native-wordmark', project.name);
    const svg = svgNode('svg', { viewBox: data.viewBox, role: 'img', 'aria-label': `${project.name} · ${variant === 'symbol' ? 'símbolo' : 'marca'}`, class: `native-mark native-mark--${variant}` });
    data.paths.forEach(d => svg.append(svgNode('path', { d, fill: 'currentColor', 'fill-rule': 'evenodd' })));
    return svg;
  }
  function section(eyebrow, title, text) {
    const el = make('section', 'case-native case-reveal');
    const head = make('div', 'native-heading');
    const left = make('div'); left.append(make('p', 'case-eyebrow', eyebrow), make('h3', '', title)); head.append(left);
    if (text) head.append(make('p', 'native-lead', text));
    el.append(head); return el;
  }
  function picture(item, cls = '') {
    const img = make('img', cls); Object.assign(img, { src: item.src, alt: item.alt || '', width: item.width, height: item.height, loading: 'lazy', decoding: 'async' }); return img;
  }
  function identity(block, project) {
    const el = section('(01 / Identidad)', block.title || 'Una marca. Distintas lecturas.', block.text);
    const stage = make('div', 'native-brand-stage');
    const art = make('div', 'native-brand-art'); art.append(mark(project));
    const controls = make('div', 'native-stage-controls');
    const versions = make('div', 'native-segments'); versions.setAttribute('aria-label', 'Versiones de la marca');
    const available = Object.keys(window.NDMarks?.[project.slug] || { logo: true });
    available.forEach((variant, index) => {
      const toggle = button(variant === 'logo' ? 'Marca' : 'Símbolo', () => {
        const nextMark = mark(project, variant);
        nextMark.classList.add('native-mark--enter');
        art.replaceChildren(nextMark);
        versions.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === toggle)));
      });
      toggle.setAttribute('aria-pressed', String(index === 0)); versions.append(toggle);
    });
    const guides = button('Ver retícula', () => {
      const active = stage.classList.toggle('show-guides'); guides.setAttribute('aria-pressed', String(active)); guides.textContent = active ? 'Ocultar retícula' : 'Ver retícula';
    }); guides.setAttribute('aria-pressed', 'false');
    controls.append(versions, guides);
    const swatches = make('div', 'native-stage-swatches');
    const caption = make('span', 'case-eyebrow');
    (block.colors || []).forEach((color, i) => {
      const change = () => { stage.style.backgroundColor = color.hex; stage.style.color = foreground(color.hex); caption.textContent = `${color.name} / ${color.hex}`; swatches.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === swatch))); };
      const swatch = button('', change, 'native-dot'); swatch.style.backgroundColor = color.hex; swatch.setAttribute('aria-label', `Ver marca sobre ${color.name}`); swatch.setAttribute('aria-pressed', String(i === 0)); swatches.append(swatch);
      if (!i) { stage.style.backgroundColor = color.hex; stage.style.color = foreground(color.hex); caption.textContent = `${color.name} / ${color.hex}`; }
    });
    const foot = make('div', 'native-stage-footer'); foot.append(caption, swatches);
    stage.append(controls, art, foot); el.append(stage); return el;
  }
  async function copy(value, status) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const focused = document.activeElement;
        const field = make('textarea', 'native-copy-field', value);
        (status.closest('dialog') || document.body).append(field); field.focus({ preventScroll: true }); field.select();
        const copied = document.execCommand('copy'); field.remove(); focused?.focus({ preventScroll: true });
        if (!copied) throw new Error('Clipboard unavailable');
      }
      status.textContent = `${value} copiado`;
    } catch { status.textContent = `Código de color: ${value}`; }
  }
  function palette(block) {
    const el = section('(02 / Color)', block.title || 'Color con intención.', block.text || 'Explorá la paleta. Elegí un color para copiar su código.');
    const status = make('p', 'native-status', 'Elegí un color para copiar su HEX.'); status.setAttribute('role', 'status');
    const chunks = block.colors.length > 6 ? Math.ceil(block.colors.length / 2) : block.colors.length;
    for (let i = 0; i < block.colors.length; i += chunks) {
      const row = make('div', 'native-palette');
      block.colors.slice(i, i + chunks).forEach(color => {
        const swatch = button('', () => copy(color.hex, status), 'native-swatch');
        swatch.style.backgroundColor = color.hex; swatch.style.color = foreground(color.hex);
        swatch.setAttribute('aria-label', `Copiar ${color.name}, ${color.hex}`);
        const rgb = color.hex.slice(1).match(/../g).map(v => parseInt(v, 16));
        swatch.append(make('strong', '', color.name), make('span', 'native-swatch__code', color.hex), make('small', '', `RGB ${rgb.join(' · ')}`)); row.append(swatch);
      }); el.append(row);
    }
    el.append(status); return el;
  }
  function typography(block, project) {
    const el = section('(03 / Tipografía)', block.title || 'Una voz que se puede probar.', block.text);
    const card = make('div', 'native-type'); card.style.setProperty('--specimen-font', block.family);
    const header = make('div', 'native-type__meta'); header.append(make('span', 'case-eyebrow', block.name), make('span', 'case-eyebrow', 'Aa — 0123456789'));
    const controls = make('div', 'native-type__controls');
    const editLabel = make('label', '', 'Escribí una palabra');
    const input = make('input'); input.type = 'text'; input.value = block.sample || project.name; input.maxLength = 64; input.autocomplete = 'off'; editLabel.append(input);
    const sizeLabel = make('label', '', 'Escala'); const range = make('input'); range.type = 'range'; range.min = 32; range.max = 180; range.value = 110; sizeLabel.append(range);
    const preview = make('p', 'native-type__preview', input.value); preview.setAttribute('aria-live', 'off');
    input.addEventListener('input', () => { preview.textContent = input.value || 'Aa'; });
    range.addEventListener('input', () => card.style.setProperty('--test-size', range.value + 'px'));
    controls.append(editLabel, sizeLabel);
    if (block.weights?.length > 1) {
      const weightLabel = make('label', '', 'Peso'); const weight = make('select');
      block.weights.forEach(value => { const option = make('option', '', String(value)); option.value = value; option.selected = value === 400; weight.append(option); });
      weight.addEventListener('change', () => { preview.style.fontWeight = weight.value; }); weightLabel.append(weight); controls.append(weightLabel);
    }
    const details = make('div', 'native-type__details');
    details.append(make('span', 'native-type__aa', 'Aa'), make('p', '', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 · ¡Hola! ¿Cómo estás?'));
    card.append(header, controls, preview, details); el.append(card); return el;
  }
  function pattern(block, project) {
    const el = section('(04 / Sistema gráfico)', block.title || 'La marca se vuelve superficie.', 'Mové la escala para explorar el patrón de la identidad.');
    const stage = make('div', 'native-pattern'); stage.style.backgroundColor = block.background; stage.style.color = block.foreground;
    const svg = svgNode('svg', { width: '100%', height: '100%', role: 'img', 'aria-label': 'Patrón vectorial de ' + project.name });
    const id = 'case-pattern-' + (++uid); const defs = svgNode('defs');
    const tile = svgNode('pattern', { id, patternUnits: 'userSpaceOnUse', width: 150, height: 120, patternTransform: 'rotate(-20)' });
    const source = mark(project);
    const viewBox = source.getAttribute('viewBox');
    const width = viewBox ? Number(viewBox.split(' ')[2]) : 600;
    const logo = svgNode('g', { transform: `translate(20 20) scale(${110 / width})` });
    if (viewBox) logo.append(...source.querySelectorAll('path'));
    else { const text = svgNode('text', { x: 0, y: 120, 'font-size': 100, fill: 'currentColor' }); text.textContent = project.name; logo.append(text); }
    tile.append(logo); defs.append(tile);
    svg.append(defs, svgNode('rect', { width: '100%', height: '100%', fill: `url(${new URL('#' + id, window.location.href).href})` }));
    const label = make('label', 'native-pattern__control', 'Escala del patrón'); const input = make('input'); input.type = 'range'; input.min = 90; input.max = 300; input.value = 150;
    input.addEventListener('input', () => { const value = Number(input.value); tile.setAttribute('width', value); tile.setAttribute('height', value * .8); logo.setAttribute('transform', `translate(20 20) scale(${value * .73 / width})`); }); label.append(input); stage.append(svg, label); el.append(stage); return el;
  }
  function thumbnails(block) {
    const el = section('(Contenido / YouTube)', block.title || 'El primer contacto con el video.', 'Retratos, titulares y contraste. Cada pieza presenta una idea desde la primera mirada.');
    const grid = make('div', 'native-thumbnail-grid');
    block.items.forEach((item, index) => { const card = make('figure', 'native-thumbnail'); const image = picture(item); const title = make('figcaption', 'visually-hidden', item.caption || `Miniatura ${String(index + 1).padStart(2, '0')}`); card.append(image, title); grid.append(card); });
    el.append(grid); return el;
  }
  function webDemo(block) {
    const el = section('(Digital / Vista navegable)', 'La interfaz, en su propio medio.', 'Una adaptación web de la propuesta de INFINITY. Explorá los planes y cambiá el formato de visualización.');
    const toolbar = make('div', 'native-segments'); const canvas = make('div', 'native-web-preview');
    for (const [label, phone] of [['Desktop', false], ['Mobile', true]]) { const toggle = button(label, () => { canvas.classList.toggle('is-phone', phone); toolbar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === toggle))); }); toggle.setAttribute('aria-pressed', String(!phone)); toolbar.append(toggle); }
    const site = make('div', 'infinity-site');
    const nav = make('div', 'infinity-nav'); nav.append(make('strong', '', 'INFINITY.'), make('span', '', 'HOME / ABOUT US / FAQS'));
    const hero = make('div', 'infinity-hero');
    hero.append(picture(block.art, 'infinity-art')); const copy = make('div'); copy.append(make('p', '', 'Your world…'), make('h4', '', 'always connected'));
    const plans = make('div', 'infinity-plans'); const action = button('Start now ↗', () => plans.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' })); copy.append(action); hero.append(copy);
    const status = make('p', 'infinity-status', 'Elegí un plan para explorar el diseño.'); status.setAttribute('role', 'status');
    for (const plan of [{ name: 'Basic', price: '0', data: '2 GB · 50 SMS' }, { name: 'Premium', price: '25', data: '10 GB · Unlimited calls' }, { name: 'Standar', price: '12', data: '20 GB · 100 SMS' }]) {
      const card = make('div', 'infinity-plan'); card.append(make('h5', '', plan.name), make('p', 'infinity-price', '$' + plan.price), make('small', '', '/ month'), make('p', '', plan.data));
      const choose = button('Choose plan', () => { plans.querySelectorAll('.infinity-plan').forEach(p => p.classList.remove('is-selected')); card.classList.add('is-selected'); plans.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === choose))); status.textContent = `${plan.name} seleccionado · Vista del prototipo, sin contratación.`; }); choose.setAttribute('aria-pressed', 'false'); card.append(choose); plans.append(card);
    }
    site.append(nav, hero, make('h4', 'infinity-plans-title', 'Choose a plan and fly without limits.'), plans, status);
    const faq = make('div', 'infinity-faq');
    for (const [title, text] of [['Recharging plans', 'Opciones de recarga y planes para conectividad móvil.'], ['Technical support', 'Soporte para configuración del dispositivo y conexión.']]) { const detail = make('details'); detail.append(make('summary', '', title), make('p', '', text)); faq.append(detail); }
    site.append(faq, make('p', 'native-demo-note', 'Adaptación interactiva del diseño publicado. Valores de la propuesta visual.'));
    canvas.append(site); el.append(toolbar, canvas); return el;
  }
  function appDemo(block, project) {
    const el = section('(Digital / Interacción)', 'Un recorrido que se puede tocar.', 'Del producto al pedido. Explorá una adaptación de las pantallas de SushiPoint.');
    const layout = make('div', 'native-app-layout'); const phone = make('div', 'native-phone');
    const brand = mark(project); const screen = make('div', 'native-app-screen');
    const selectors = make('div', 'native-app-steps');
    let count = 1, step = 0;
    const focusHeading = () => { const heading = screen.querySelector('h4'); heading.tabIndex = -1; heading.focus({ preventScroll: true }); };
    const render = (next, focus = false) => {
      step = next; screen.replaceChildren(); selectors.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === step)));
      if (step === 2) { screen.append(make('div', 'native-app-check', '✓'), make('h4', '', '¡Pedido confirmado!'), make('p', '', 'Así cierra el recorrido del prototipo.'), button('Volver al menú', () => render(0, true))); if (focus) focusHeading(); return; }
      screen.append(make('p', 'native-app-tag', step === 0 ? 'Sushi de la casa' : 'Tu pedido'), picture(block.art, 'native-app-food'), make('h4', '', 'California Roll'), make('p', '', 'Salmón · palta · arroz · queso crema'));
      const price = make('p', 'native-app-price');
      if (step === 1) screen.append(price);
      const quantity = make('div', 'native-app-quantity'); const value = make('output', '', String(count)); value.setAttribute('aria-live', 'polite');
      const update = delta => { count = Math.max(1, Math.min(9, count + delta)); value.textContent = count; price.textContent = '$' + (1500 * count).toLocaleString('es-UY'); };
      quantity.append(button('−', () => update(-1)), value, button('+', () => update(1)));
      update(0);
      quantity.querySelector('button').setAttribute('aria-label', 'Quitar una unidad'); quantity.querySelectorAll('button')[1].setAttribute('aria-label', 'Agregar una unidad');
      screen.append(quantity, button(step === 0 ? 'Agregar al pedido' : 'Confirmar pedido de prueba', () => render(step + 1, true)));
      if (focus) focusHeading();
    };
    ['Menú', 'Pedido', 'Confirmación'].forEach((label, i) => { const b = button(label, () => render(i)); b.setAttribute('aria-pressed', String(i === 0)); selectors.append(b); });
    const note = make('div', 'native-app-copy'); note.append(make('p', 'case-eyebrow', 'Poppins / interfaz móvil'), make('h4', '', 'Explorar. Elegir. Confirmar.'), make('p', '', 'Jerarquías claras, acciones visibles y un sistema que acompaña cada paso.'), selectors, make('p', 'native-demo-note', 'Demo del diseño. No se procesan pedidos ni pagos.'));
    screen.setAttribute('aria-live', 'polite');
    phone.append(make('span', 'native-phone-time', '9:41'), brand, screen); render(0); layout.append(note, phone); el.append(layout); return el;
  }
  function photoStory(block) {
    const el = section('(Fotografía / Editorial)', block.title, block.text); el.classList.add('native-photo-story');
    const gallery = make('div', 'native-photo-grid'); block.items.forEach(item => { const figure = make('figure'); figure.append(picture(item), make('figcaption', '', item.caption || '')); gallery.append(figure); }); el.append(gallery); return el;
  }
  const renderers = { identity, palette, typography, pattern, thumbnails, webDemo, appDemo, photoStory };
  window.NDCaseBlocks = Object.freeze({ mark, render(block, project) { return renderers[block.type]?.(block, project) || null; } });
})();

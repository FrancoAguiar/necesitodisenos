const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'projects-data.js'), 'utf8'), context);
const projects = context.window.NDProjects;

test('project IDs, slugs and order remain unique and every case has editorial metadata', () => {
  assert(projects.length > 0);
  for (const field of ['id', 'slug', 'order']) assert.equal(new Set(projects.map(p => p[field])).size, projects.length, `duplicate ${field}`);
  for (const project of projects) {
    assert.match(project.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const field of ['name', 'client', 'category', 'year', 'description', 'background', 'foreground']) assert(project[field], `${project.slug}: missing ${field}`);
    assert(Array.isArray(project.services));
    assert(Array.isArray(project.blocks));
    assert(Array.isArray(project.gallery));
    assert(Number.isFinite(project.order));
  }
});

test('all local portfolio images, video sources and posters exist and have reserved dimensions', () => {
  function exists(url) {
    assert(url && url.startsWith('./'), `media must be a local project resource: ${url}`);
    assert(fs.existsSync(path.join(root, url.split('?')[0])), `missing asset ${url}`);
  }
  function media(item) {
    exists(item.src);
    if (item.mobile) exists(item.mobile);
    if (item.poster) exists(item.poster);
    assert(item.width > 0 && item.height > 0, `missing dimensions ${item.src}`);
    assert(item.alt, `missing accessible description ${item.src}`);
  }
  for (const project of projects) {
    media(project.cover);
    if (project.hero) media(project.hero);
    if (project.coverVideo) exists(project.coverVideo.src);
    for (const block of [...project.blocks, ...project.gallery]) {
      if (block.art) media(block.art);
      if (block.items) {
        if (block.type === 'media' || !block.type) assert(['full', 'pair', 'trio'].includes(block.layout));
        block.items.forEach(media);
      }
    }
  }
});

test('every displayed asset has provenance; reconstructed boards are documented and removed', () => {
  const imports = JSON.parse(fs.readFileSync(path.join(root, 'assets/projects/sources.json'), 'utf8'));
  const referenced = new Set();
  for (const project of projects) {
    const imported = imports.find(item => String(item.id) === project.id.replace('behance-', ''));
    assert(imported, `missing provenance for ${project.slug}`);
    assert.equal(project.source.url, imported.url);
    assert.equal(project.year, imported.published.slice(0, 4));
    const media = [project.cover, project.hero, ...project.blocks.flatMap(block => [...(block.items || []), block.art]), ...project.gallery.flatMap(row => row.items || [])].filter(Boolean);
    const files = new Set(media.map(item => item.src));
    for (const item of imported.images) {
      if (item.rendering === 'native') {
        assert(item.replacedBy.length, `missing reconstruction record ${item.local}`);
        assert(!fs.existsSync(path.join(root, item.local)), `unused raster board ${item.local}`);
      } else assert(files.has(item.local), `unpublished image ${item.local}`);
      assert(item.original.startsWith('https://mir-s3-cdn-cf.behance.net/'));
    }
    const known = new Set([...imported.images.filter(item => item.rendering === 'image'), ...(imported.derivatives || [])].map(item => item.local));
    for (const file of files) assert(known.has(file), `missing source record ${file}`);
    files.forEach(file => referenced.add(file));
  }
  for (const entry of fs.readdirSync(path.join(root, 'assets/projects'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const file of fs.readdirSync(path.join(root, 'assets/projects', entry.name))) {
      assert(referenced.has(`./assets/projects/${entry.name}/${file}`), `unused portfolio asset ${file}`);
    }
  }
});


test('native brand cases have valid color values and vector artwork without raster embeds', () => {
  const marksContext = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'case-marks.js'), 'utf8'), marksContext);
  for (const project of projects) {
    if (project.blocks.some(block => block.type === 'identity')) {
      assert(marksContext.window.NDMarks[project.slug]?.logo, `missing mark for ${project.slug}`);
      for (const mark of Object.values(marksContext.window.NDMarks[project.slug])) {
        assert.match(mark.viewBox, /^0 0 [1-9][0-9]* [1-9][0-9]*$/);
        assert(mark.paths.length > 0);
        mark.paths.forEach(d => assert.match(d, /^M/));
      }
    }
    for (const block of project.blocks) {
      for (const color of block.colors || []) {
        assert.match(color.hex, /^#[0-9a-f]{6}$/i, `${project.slug}: invalid color`);
        assert(color.name);
      }
    }
  }
});

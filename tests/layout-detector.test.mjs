import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadBrowserScript(relPath) {
  const absPath = path.join(ROOT, relPath);
  const code = fs.readFileSync(absPath, 'utf8');
  const context = { console, setTimeout, clearTimeout, URL };
  context.globalThis = context;
  context.self = context;
  vm.runInNewContext(code, context, { filename: absPath });
  return context;
}

const shared = loadBrowserScript('shared.js').CRYouTubeLayoutShared;
const detector = loadBrowserScript('layout-detector.js').CRYouTubeLayoutDetector;

const { DEFAULT_SETTINGS, normalizeSettings } = shared;
const { isWatchPage, findPlayerElement, detectWatchLayout } = detector;

// Minimal lightweight DOM mock supporting the subset of CSS selectors used by layout-detector.js.
class MockElement {
  constructor(tagName, attrs = {}, text = '', children = [], computed = {}) {
    this.tagName = tagName.toUpperCase();
    this.attrs = { ...attrs };
    this._ownText = text;
    this.children = [];
    this.parentElement = null;
    this.ownerDocument = null;
    this._computed = { position: 'static', ...computed };

    for (const child of children) {
      this.appendChild(child);
    }
  }

  appendChild(child) {
    child.parentElement = this;
    if (this.ownerDocument) child._setDoc(this.ownerDocument);
    this.children.push(child);
    return child;
  }

  _setDoc(doc) {
    this.ownerDocument = doc;
    for (const child of this.children) child._setDoc(doc);
  }

  get className() {
    return this.attrs.class || '';
  }

  get textContent() {
    return [this._ownText, ...this.children.map((c) => c.textContent)].join(' ').trim();
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }

  matches(selectorList) {
    return selectorList
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .some((sel) => matchesComplex(this, sel));
  }

  querySelector(selectorList) {
    return this.querySelectorAll(selectorList)[0] || null;
  }

  querySelectorAll(selectorList) {
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (child.matches(selectorList)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }
}

function matchesSimple(el, simple) {
  let remaining = simple.trim();
  if (!remaining) return false;

  // Tag prefix
  const tagMatch = remaining.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
  if (tagMatch) {
    if (el.tagName !== tagMatch[0].toUpperCase()) return false;
    remaining = remaining.slice(tagMatch[0].length);
  }

  // Attribute selectors [attr], [attr="val"], [attr*="val"], [attr*="val" i]
  const attrRe = /\[([a-zA-Z0-9_-]+)(?:(\*?=)"([^"]*)"(?:\s+(i))?)?\]/g;
  remaining = remaining.replace(attrRe, (_m, name, op, val, flag) => {
    if (!op) {
      if (!el.hasAttribute(name)) return '__FAIL__';
      return '';
    }
    const actual = el.getAttribute(name);
    if (actual === null) return '__FAIL__';
    const a = flag ? actual.toLowerCase() : actual;
    const b = flag ? val.toLowerCase() : val;
    if (op === '=' && a !== b) return '__FAIL__';
    if (op === '*=' && !a.includes(b)) return '__FAIL__';
    return '';
  });
  if (remaining.includes('__FAIL__')) return false;

  // Class selectors .foo
  const classList = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
  const clsRe = /\.([a-zA-Z0-9_-]+)/g;
  remaining = remaining.replace(clsRe, (_m, cls) => {
    if (!classList.includes(cls)) return '__FAIL__';
    return '';
  });
  if (remaining.includes('__FAIL__')) return false;

  return remaining.trim() === '';
}

function matchesComplex(el, selector) {
  const parts = selector.trim().split(/\s+/);
  if (!matchesSimple(el, parts[parts.length - 1])) return false;

  let cur = el.parentElement;
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    let found = false;
    while (cur) {
      if (matchesSimple(cur, parts[i])) {
        found = true;
        cur = cur.parentElement;
        break;
      }
      cur = cur.parentElement;
    }
    if (!found) return false;
  }
  return true;
}

function makeDoc(rootChildren) {
  const body = new MockElement('body', {}, '', rootChildren);
  const html = new MockElement('html', {}, '', [body]);
  const doc = {
    documentElement: html,
    body,
    querySelector: (s) => html.querySelector(s),
    querySelectorAll: (s) => html.querySelectorAll(s),
  };
  html._setDoc(doc);
  return doc;
}

const mockWin = {
  getComputedStyle: (el) => el._computed || { position: 'static' },
};

function h(tag, attrs = {}, text = '', children = [], computed = {}) {
  return new MockElement(tag, attrs, text, children, computed);
}

test('isWatchPage matches standard and localized Crunchyroll watch URLs only', () => {
  assert.equal(isWatchPage('/watch/G649P49MY/marrying-by-contesting'), true);
  assert.equal(isWatchPage('/watch/G649P49MY'), true);
  assert.equal(isWatchPage('/es-es/watch/G649P49MY/slug'), true);
  assert.equal(isWatchPage('/pt-br/watch/ABC123/ep'), true);
  assert.equal(isWatchPage('/fr/watch/ABC123/ep'), true);
  assert.equal(isWatchPage('/ja/watch/ABC123/ep'), true);

  assert.equal(isWatchPage('/'), false);
  assert.equal(isWatchPage('/series/G0XHWM1Q7/link-click'), false);
  assert.equal(isWatchPage('/videos/popular'), false);
  assert.equal(isWatchPage('/simulcasts/seasons/spring'), false);
  assert.equal(isWatchPage('/watch'), false);
  assert.equal(isWatchPage('/watchlist'), false);
});

test('normalizeSettings clamps sidebar width and snaps to 10px increments', () => {
  assert.deepEqual({ ...normalizeSettings(undefined) }, { ...DEFAULT_SETTINGS });
  assert.deepEqual(
    {
      ...normalizeSettings({
        enabled: false,
        sidebarWidthPx: 200,
        roundedPlayer: false,
        stickySidebar: false,
        fitAboveFold: false,
      }),
    },
    {
      enabled: false,
      sidebarWidthPx: 300,
      roundedPlayer: false,
      stickySidebar: false,
      fitAboveFold: false,
    },
  );
  assert.equal(normalizeSettings({ sidebarWidthPx: 999 }).sidebarWidthPx, 460);
  assert.equal(normalizeSettings({ sidebarWidthPx: 376 }).sidebarWidthPx, 380);
  assert.equal(normalizeSettings({ sidebarWidthPx: 'invalid' }).sidebarWidthPx, 380);
});

test('detectWatchLayout classifies classic Crunchyroll watch DOM without moving nodes', () => {
  const iframe = h('iframe', { src: 'https://static.crunchyroll.com/vilos-v2/web/vilos/player.html' });
  const placeholder = h('div', { class: 'video-player-placeholder' }, '', [iframe]);
  const player = h('div', { class: 'video-player-wrapper' }, '', [placeholder]);

  const info = h('div', { class: 'current-media-wrapper' }, '', [
    h('div', { class: 'erc-current-media-info' }, '', [
      h('a', { class: 'show-title-link' }, 'LINK CLICK'),
      h('h1', {}, 'E5.5 - Marrying by Contesting'),
    ]),
  ]);

  const sidebar = h('div', { class: 'erc-watch-episode-layout__sidebar' }, '', [
    h('h3', {}, 'NEXT EPISODE'),
    h('a', { class: 'erc-up-next-section' }, 'E6 - Search of the Child'),
    h('h3', {}, 'PREVIOUS EPISODE'),
  ]);

  const bodyWrapper = h('div', { class: 'body-wrapper' }, '', [info, sidebar]);
  const layoutRoot = h('div', { class: 'erc-watch-episode-layout' }, '', [player, bodyWrapper]);
  const header = h('header', { class: 'erc-large-header' }, 'Crunchyroll');
  const doc = makeDoc([header, h('main', {}, '', [layoutRoot])]);

  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.root, layoutRoot);
  assert.equal(result.playerShell, null);
  assert.equal(result.player, player);
  assert.deepEqual([...result.playerInners], [iframe, placeholder]);
  assert.deepEqual([...result.contents], [bodyWrapper]);
  assert.equal(result.info, info);
  assert.equal(result.sidebar, sidebar);
  assert.deepEqual([...result.extras], []);
});

test('detectWatchLayout supports hashed CSS-module classes and playerShell spacer', () => {
  const video = h('video', {});
  const player = h('div', { class: 'video-player-wrapper--a1b2c' }, '', [video]);
  const spacer = h('div', { class: 'video-player-spacer--x9y8z' }, '', [player]);

  const info = h('div', { class: 'current-media-wrapper--k3l4m' }, '', [
    h('h1', {}, 'Episode Title'),
  ]);
  const sidebar = h('div', { class: 'episode-sidebar--p5q6r' }, '', [
    h('h3', {}, 'NEXT EPISODE'),
  ]);
  const innerWrap = h('div', { class: 'content-inner--z0' }, '', [info, sidebar]);
  const bodyWrapper = h('div', { class: 'body-wrapper--g7h8i' }, '', [innerWrap]);
  const layoutRoot = h('div', { class: 'erc-watch-episode-layout--r1s2t' }, '', [spacer, bodyWrapper]);
  const doc = makeDoc([h('header', {}, 'Nav'), layoutRoot]);

  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.root, layoutRoot);
  assert.equal(result.playerShell, spacer);
  assert.equal(result.player, player);
  assert.deepEqual([...result.playerInners], [video]);
  assert.deepEqual([...result.contents], [bodyWrapper, innerWrap]);
  assert.equal(result.info, info);
  assert.equal(result.sidebar, sidebar);
});

test('detectWatchLayout falls back to structural detection when classes change', () => {
  const iframe = h('iframe', { src: 'https://static.crunchyroll.com/player' });
  const playerBox = h('div', { class: 'stage-a' }, '', [iframe]);

  const titleArea = h('div', { class: 'meta-b' }, '', [
    h('h1', {}, 'Episode 1 - Pilot'),
    h('p', {}, 'Originally released May 28, 2021'),
  ]);
  const upNextArea = h('div', { class: 'rail-c' }, '', [
    h('h2', {}, 'Next Episode'),
    h('a', {}, 'Episode 2'),
  ]);
  const bodyWrap = h('div', { class: 'grid-d' }, '', [titleArea, upNextArea]);
  const watchRoot = h('section', { class: 'view-e' }, '', [playerBox, bodyWrap]);
  const doc = makeDoc([h('header', {}, 'Top'), h('main', {}, '', [watchRoot])]);

  assert.equal(findPlayerElement(doc), playerBox);
  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.root, watchRoot);
  assert.equal(result.player, playerBox);
  assert.equal(result.info, titleArea);
  assert.equal(result.sidebar, upNextArea);
  assert.deepEqual([...result.contents], [bodyWrap]);
});

test('detectWatchLayout places comments/extra siblings below info and ignores overlays/toast', () => {
  const iframe = h('iframe', { src: 'https://static.crunchyroll.com/player' });
  const player = h('div', { class: 'video-player-wrapper' }, '', [iframe]);

  const info = h('div', { class: 'current-media-wrapper' }, '', [
    h('h1', {}, 'E5.5 - Marrying by Contesting'),
  ]);
  const sidebar = h('div', { class: 'sidebar-wrapper' }, '', [
    h('h3', {}, 'NEXT EPISODE'),
  ]);
  const comments = h('section', { class: 'comments-section' }, 'Comments list');
  const toastOverlay = h('div', { 'data-cr-auto-skip-ui': 'true' }, 'Intro skipped');
  const floatingModal = h('div', { class: 'modal' }, 'Dialog', [], { position: 'fixed' });
  const emptyDiv = h('div', { class: 'spacer' }, '');

  const bodyWrapper = h('div', { class: 'body-wrapper' }, '', [
    info,
    sidebar,
    toastOverlay,
    floatingModal,
    emptyDiv,
  ]);
  const layoutRoot = h('div', { class: 'erc-watch-episode-layout' }, '', [
    player,
    bodyWrapper,
    comments,
  ]);
  const doc = makeDoc([h('header', {}, 'Nav'), layoutRoot]);

  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.info, info);
  assert.equal(result.sidebar, sidebar);
  assert.deepEqual([...result.extras], [comments]);
});

test('detectWatchLayout handles standalone movies without a sidebar', () => {
  const iframe = h('iframe', { src: 'https://static.crunchyroll.com/player' });
  const player = h('div', { class: 'video-player-wrapper' }, '', [iframe]);
  const info = h('div', { class: 'current-media-wrapper' }, '', [
    h('h1', {}, 'Feature Movie'),
  ]);
  const bodyWrapper = h('div', { class: 'body-wrapper' }, '', [info]);
  const layoutRoot = h('div', { class: 'erc-watch-episode-layout' }, '', [player, bodyWrapper]);
  const doc = makeDoc([h('header', {}, 'Nav'), layoutRoot]);

  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.info, info);
  assert.equal(result.sidebar, null);
  assert.deepEqual([...result.extras], []);
});

test('detectWatchLayout does not split a standalone leaf info block into fake columns', () => {
  const iframe = h('iframe', { src: 'https://static.crunchyroll.com/player' });
  const player = h('div', { class: 'video-player-wrapper' }, '', [iframe]);
  const leafInfo = h('div', { class: 'details-only' }, '', [
    h('h1', {}, 'Standalone Movie Title'),
    h('p', {}, 'Synopsis text goes here.'),
  ]);
  const bodyWrapper = h('div', { class: 'body-wrapper' }, '', [leafInfo]);
  const layoutRoot = h('div', { class: 'erc-watch-episode-layout' }, '', [player, bodyWrapper]);
  const doc = makeDoc([h('header', {}, 'Nav'), layoutRoot]);

  const result = detectWatchLayout(doc, { window: mockWin });
  assert.ok(result);
  assert.equal(result.info, leafInfo);
  assert.equal(result.sidebar, null);
  assert.deepEqual([...result.contents], [bodyWrapper]);
});

test('detectWatchLayout returns null when no player is present or player is in header', () => {
  const headerVideo = h('header', {}, '', [
    h('div', { class: 'video-player-wrapper' }, '', [h('video', {})]),
  ]);
  const doc = makeDoc([headerVideo, h('main', {}, '', [h('h1', {}, 'Home Page')])]);
  assert.equal(detectWatchLayout(doc, { window: mockWin }), null);
});

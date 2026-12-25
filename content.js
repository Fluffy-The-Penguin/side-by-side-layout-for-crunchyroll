/* global CRYouTubeLayoutShared, CRYouTubeLayoutDetector */
(function initContent() {
  'use strict';

  const {
    extApi,
    DEFAULT_SETTINGS,
    normalizeSettings,
    loadSettings,
  } = CRYouTubeLayoutShared;

  const {
    isWatchPage,
    detectWatchLayout,
  } = CRYouTubeLayoutDetector;

  if (!extApi || !document) return;
  if (window.__crYouTubeLayoutInitialized) return;
  window.__crYouTubeLayoutInitialized = true;

  const ROLE_ATTR = 'data-cryt-role';
  const INNER_ATTR = 'data-cryt-player-inner';
  const HAS_SIDEBAR_ATTR = 'data-cryt-has-sidebar';
  const FALLBACK_POLL_MS = 1000;

  let settings = { ...DEFAULT_SETTINGS };
  let lastUrl = location.href;
  let taggedElements = new Set();
  let taggedInners = new Set();
  let currentRoot = null;
  let applyScheduled = false;
  let observer = null;
  let headerResizeObserver = null;
  let pollTimer = null;
  let observedHeader = null;

  function setRootAttribute(name, value) {
    const html = document.documentElement;
    if (!html) return;
    if (value === null || value === undefined) {
      html.removeAttribute(name);
    } else if (html.getAttribute(name) !== String(value)) {
      html.setAttribute(name, String(value));
    }
  }

  function applySettingsAttributes() {
    const html = document.documentElement;
    if (!html) return;

    const watch = isWatchPage(location.pathname);
    setRootAttribute('data-cryt-enabled', settings.enabled ? 'true' : 'false');
    setRootAttribute('data-cryt-watch', watch ? 'true' : 'false');
    setRootAttribute('data-cryt-rounded', settings.roundedPlayer ? 'true' : 'false');
    setRootAttribute('data-cryt-sticky', settings.stickySidebar ? 'true' : 'false');
    setRootAttribute('data-cryt-fit-fold', settings.fitAboveFold ? 'true' : 'false');

    const widthPx = `${settings.sidebarWidthPx}px`;
    if (html.style.getPropertyValue('--cryt-user-sidebar-w') !== widthPx) {
      html.style.setProperty('--cryt-user-sidebar-w', widthPx);
    }
  }

  function measureHeaderHeight() {
    const html = document.documentElement;
    if (!html || !document.body) return;

    const header =
      document.querySelector('header') ||
      document.querySelector('.erc-large-header') ||
      document.querySelector('[class*="erc-header"]');

    if (header !== observedHeader) {
      if (headerResizeObserver) {
        headerResizeObserver.disconnect();
      }
      observedHeader = header;
      if (header && typeof ResizeObserver === 'function') {
        headerResizeObserver = new ResizeObserver(() => {
          updateHeaderVar(header);
        });
        headerResizeObserver.observe(header);
      }
    }

    updateHeaderVar(header);
  }

  function updateHeaderVar(header) {
    const html = document.documentElement;
    if (!html) return;
    if (!header) {
      html.style.setProperty('--cryt-header-h', '60px');
      return;
    }
    const rect = header.getBoundingClientRect();
    if (rect.height > 20 && rect.height < 160) {
      const value = `${Math.round(rect.height)}px`;
      if (html.style.getPropertyValue('--cryt-header-h') !== value) {
        html.style.setProperty('--cryt-header-h', value);
      }
    }
  }

  function clearLayoutTags() {
    for (const el of taggedElements) {
      if (el && typeof el.removeAttribute === 'function') {
        el.removeAttribute(ROLE_ATTR);
        el.removeAttribute(HAS_SIDEBAR_ATTR);
      }
    }
    for (const el of taggedInners) {
      if (el && typeof el.removeAttribute === 'function') {
        el.removeAttribute(INNER_ATTR);
      }
    }
    taggedElements.clear();
    taggedInners.clear();
    currentRoot = null;
  }

  function setRole(el, role, nextTagged) {
    if (!el || typeof el.setAttribute !== 'function') return;
    if (el.getAttribute(ROLE_ATTR) !== role) {
      el.setAttribute(ROLE_ATTR, role);
    }
    nextTagged.add(el);
  }

  function applyLayout() {
    applySettingsAttributes();

    const active = settings.enabled && isWatchPage(location.pathname);
    if (!active || !document.body) {
      if (taggedElements.size > 0 || taggedInners.size > 0) {
        clearLayoutTags();
      }
      return;
    }

    measureHeaderHeight();

    const layout = detectWatchLayout(document, { window });
    if (!layout) {
      if (taggedElements.size > 0 || taggedInners.size > 0) {
        clearLayoutTags();
      }
      return;
    }

    const nextTagged = new Set();
    const nextInners = new Set();

    setRole(layout.root, 'root', nextTagged);
    const hasSidebar = layout.sidebar ? 'true' : 'false';
    if (layout.root.getAttribute(HAS_SIDEBAR_ATTR) !== hasSidebar) {
      layout.root.setAttribute(HAS_SIDEBAR_ATTR, hasSidebar);
    }

    if (layout.playerShell) {
      setRole(layout.playerShell, 'player-shell', nextTagged);
    }
    setRole(layout.player, 'player', nextTagged);

    for (const innerEl of layout.playerInners || []) {
      if (innerEl.getAttribute(INNER_ATTR) !== 'true') {
        innerEl.setAttribute(INNER_ATTR, 'true');
      }
      nextInners.add(innerEl);
    }

    for (const contentEl of layout.contents || []) {
      setRole(contentEl, 'contents', nextTagged);
    }
    if (layout.info) {
      setRole(layout.info, 'info', nextTagged);
    }
    if (layout.sidebar) {
      setRole(layout.sidebar, 'sidebar', nextTagged);
    }
    for (const extraEl of layout.extras || []) {
      setRole(extraEl, 'extra', nextTagged);
    }

    // Remove stale tags on elements that are no longer part of the active layout.
    for (const oldEl of taggedElements) {
      if (!nextTagged.has(oldEl) && typeof oldEl.removeAttribute === 'function') {
        oldEl.removeAttribute(ROLE_ATTR);
        oldEl.removeAttribute(HAS_SIDEBAR_ATTR);
      }
    }
    for (const oldInner of taggedInners) {
      if (!nextInners.has(oldInner) && typeof oldInner.removeAttribute === 'function') {
        oldInner.removeAttribute(INNER_ATTR);
      }
    }

    taggedElements = nextTagged;
    taggedInners = nextInners;
    currentRoot = layout.root;
  }

  function scheduleApply() {
    if (applyScheduled) return;
    applyScheduled = true;
    requestAnimationFrame(() => {
      applyScheduled = false;
      applyLayout();
    });
  }

  function handleUrlChange() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      scheduleApply();
    }
  }

  function patchHistoryEvents() {
    // Detect SPA route changes promptly without touching page globals directly:
    // rely on popstate, hashchange, MutationObserver, and fallback polling.
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('resize', () => {
      if (currentRoot) measureHeaderHeight();
    }, { passive: true });
  }

  function startObserver() {
    if (observer || !document.body) return;

    observer = new MutationObserver((mutations) => {
      handleUrlChange();

      // Ignore mutations that only changed our own data-cryt-* attributes.
      let relevant = false;
      for (const m of mutations) {
        if (m.type === 'childList') {
          relevant = true;
          break;
        }
        if (m.type === 'attributes' && !m.attributeName?.startsWith('data-cryt-')) {
          relevant = true;
          break;
        }
      }
      if (relevant) {
        scheduleApply();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    pollTimer = setInterval(() => {
      handleUrlChange();
      if (settings.enabled && isWatchPage(location.pathname)) {
        if (!currentRoot || !currentRoot.isConnected) {
          scheduleApply();
        }
      } else if (taggedElements.size > 0) {
        clearLayoutTags();
        applySettingsAttributes();
      }
    }, FALLBACK_POLL_MS);

    scheduleApply();
  }

  async function init() {
    // Set watch attribute immediately at document_start to minimize layout flash.
    applySettingsAttributes();
    patchHistoryEvents();

    try {
      settings = await loadSettings();
    } catch (err) {
      console.error('[CR Side-by-Side Layout] Failed to load settings:', err);
    }

    applySettingsAttributes();

    extApi.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const patch = {};
      for (const [key, change] of Object.entries(changes)) {
        patch[key] = change.newValue;
      }
      settings = normalizeSettings({ ...settings, ...patch });
      scheduleApply();
    });

    if (document.body) {
      startObserver();
      applyLayout();
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        startObserver();
        applyLayout();
      }, { once: true });
    }
  }

  init();
})();

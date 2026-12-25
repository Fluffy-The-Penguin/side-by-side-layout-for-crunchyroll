(function initLayoutDetector(rootGlobal) {
  'use strict';

  const WATCH_PATH_RE = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?watch\/[^/]+/i;

  const IGNORED_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEMPLATE',
    'LINK',
    'META',
  ]);

  const CHROME_TAGS = new Set(['HEADER', 'NAV', 'FOOTER']);

  const PLAYER_SELECTORS = [
    '.erc-watch-episode-layout .video-player-wrapper',
    '.erc-watch-episode .video-player-wrapper',
    '.video-player-wrapper',
    '[data-t="video-player-wrapper"]',
    '[class*="video-player-wrapper"]',
    '.erc-watch-episode-layout [class*="player-wrapper"]',
    '[class*="video-player-spacer"]',
  ];

  const MEDIA_SELECTORS = [
    'iframe[src*="static.crunchyroll.com"]',
    'iframe[src*="vilos"]',
    'iframe[data-t*="video"]',
    'iframe[title*="video" i]',
    'iframe[title*="player" i]',
    '[data-t="video-player"]',
    'video',
  ];

  const ROOT_SELECTOR_HINT =
    '.erc-watch-episode-layout, [class*="erc-watch-episode-layout"], [class*="watch-episode-layout"]';

  const BODY_WRAPPER_SELECTOR =
    '.body-wrapper, [data-t="watch-body"], [class*="body-wrapper"], [class*="watch-body"]';

  const INFO_SELECTORS = [
    '.current-media-wrapper',
    '.erc-current-media-info',
    '[data-t="current-media-info"]',
    '[data-t="media-info"]',
    '[data-t="episode-info"]',
    '[data-t="episode-title"]',
    '[class*="current-media-wrapper"]',
    '[class*="current-media-info"]',
    '[class*="media-info"]',
    '[class*="episode-info"]',
    '.show-title-link',
    '[class*="show-title-link"]',
    'h1',
  ];

  const SIDEBAR_SELECTORS = [
    '.erc-watch-episode-layout__sidebar',
    '[data-t="up-next"]',
    '[data-t*="up-next"]',
    '[data-t*="next-episode"]',
    '[data-t*="previous-episode"]',
    'a.erc-up-next-section',
    '.erc-up-next-section',
    '[class*="up-next"]',
    '[class*="next-episode"]',
    '[class*="previous-episode"]',
    '[class*="episode-sidebar"]',
    '[class*="watch-sidebar"]',
    '[class*="sidebar-wrapper"]',
    '[class*="sidebar"]',
    'aside',
  ];

  const SIDEBAR_HEADING_RE =
    /\b(?:next episode|up next|previous episode|siguiente episodio|episodio anterior|épisode suivant|épisode précédent|próximo episódio|episódio anterior|nächste folge|vorherige folge|prossimo episodio|episodio precedente)\b|次のエピソード|前のエピソード/i;

  function isWatchPage(pathname) {
    if (typeof pathname !== 'string') return false;
    return WATCH_PATH_RE.test(pathname);
  }

  function getTag(el) {
    return el && typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  }

  function getClassString(el) {
    if (!el) return '';
    if (typeof el.className === 'string') return el.className;
    if (typeof el.getAttribute === 'function') return el.getAttribute('class') || '';
    return '';
  }

  function getAttr(el, name) {
    if (!el || typeof el.getAttribute !== 'function') return '';
    return el.getAttribute(name) || '';
  }

  function safeQuery(el, selector) {
    if (!el || typeof el.querySelector !== 'function') return null;
    try {
      return el.querySelector(selector);
    } catch {
      return null;
    }
  }

  function safeQueryAll(el, selector) {
    if (!el || typeof el.querySelectorAll !== 'function') return [];
    try {
      return Array.from(el.querySelectorAll(selector));
    } catch {
      return [];
    }
  }

  function safeMatches(el, selector) {
    if (!el || typeof el.matches !== 'function') return false;
    try {
      return el.matches(selector);
    } catch {
      return false;
    }
  }

  function getElementChildren(el) {
    if (!el) return [];
    if (el.children && typeof el.children.length === 'number') {
      return Array.from(el.children);
    }
    return [];
  }

  function isInChromeRegion(el) {
    let cur = el;
    while (cur) {
      if (CHROME_TAGS.has(getTag(cur))) return true;
      cur = cur.parentElement || null;
    }
    return false;
  }

  function containsChromeRegion(el) {
    if (!el) return false;
    if (CHROME_TAGS.has(getTag(el))) return true;
    return Boolean(safeQuery(el, 'header, nav[role="navigation"]'));
  }

  function isOutOfFlow(el, win) {
    if (!el || !win || typeof win.getComputedStyle !== 'function') return false;
    try {
      const style = win.getComputedStyle(el);
      return style.position === 'fixed' || style.position === 'absolute';
    } catch {
      return false;
    }
  }

  function isIgnoredOrEmpty(el, win) {
    if (!el) return true;
    const tag = getTag(el);
    if (!tag || IGNORED_TAGS.has(tag) || CHROME_TAGS.has(tag)) return true;
    if (getAttr(el, 'data-cr-auto-skip-ui') === 'true') return true;
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) return true;
    if (isOutOfFlow(el, win)) return true;

    const text = (el.textContent || '').trim();
    if (text.length > 0) return false;

    const hasContentNode = Boolean(
      safeQuery(el, 'img, svg, video, iframe, button, a, input, select, textarea'),
    );
    return !hasContentNode;
  }

  function matchesAny(el, selectors) {
    for (const sel of selectors) {
      if (safeMatches(el, sel)) return true;
    }
    return false;
  }

  function containsAny(el, selectors) {
    for (const sel of selectors) {
      if (safeMatches(el, sel) || safeQuery(el, sel)) return true;
    }
    return false;
  }

  function hasInfoSignal(el) {
    return containsAny(el, INFO_SELECTORS);
  }

  function hasSidebarSignal(el) {
    if (!el) return false;
    if (containsAny(el, SIDEBAR_SELECTORS)) return true;
    const headings = safeQueryAll(el, 'h1, h2, h3, h4, h5, [role="heading"]');
    for (const heading of headings) {
      if (SIDEBAR_HEADING_RE.test((heading.textContent || '').trim())) return true;
    }
    const text = (el.textContent || '').trim();
    if (text.length > 0 && text.length < 1200 && SIDEBAR_HEADING_RE.test(text)) {
      return true;
    }
    return false;
  }

  function isInfoPreferredOverSidebar(el) {
    if (!el) return false;
    const cls = getClassString(el);
    const dataT = getAttr(el, 'data-t');
    if (/current-media|media-info|episode-info/i.test(cls)) return true;
    if (/current-media|media-info|episode-info/i.test(dataT)) return true;
    if (safeMatches(el, 'h1') || safeQuery(el, 'h1')) return true;
    if (safeQuery(el, '.show-title-link, [class*="show-title-link"], [data-t="episode-title"]')) {
      return true;
    }
    return false;
  }

  function isSidebarExplicit(el) {
    if (!el) return false;
    if (getTag(el) === 'ASIDE') return true;
    const cls = getClassString(el);
    const dataT = getAttr(el, 'data-t');
    if (/sidebar|up-next|next-episode|previous-episode/i.test(cls)) return true;
    if (/sidebar|up-next|next-episode|previous-episode/i.test(dataT)) return true;
    return false;
  }

  function hasPlayerDescendant(el) {
    if (!el) return false;
    if (matchesAny(el, PLAYER_SELECTORS)) return true;
    return containsAny(el, MEDIA_SELECTORS);
  }

  function getDirectChildContaining(parent, target) {
    let cur = target;
    while (cur && cur.parentElement && cur.parentElement !== parent) {
      cur = cur.parentElement;
    }
    return cur && cur.parentElement === parent ? cur : null;
  }

  function findPlayerElement(doc) {
    if (!doc) return null;

    // Tier 1: known Crunchyroll player wrapper selectors.
    for (const sel of PLAYER_SELECTORS) {
      const candidates = safeQueryAll(doc, sel);
      for (const el of candidates) {
        if (isInChromeRegion(el)) continue;
        // Skip wrappers that also contain episode metadata or sidebar.
        if (hasInfoSignal(el) && !safeMatches(el, '[class*="video-player-wrapper"]')) {
          continue;
        }
        if (hasSidebarSignal(el) && !safeMatches(el, '[class*="video-player-wrapper"]')) {
          continue;
        }
        return el;
      }
    }

    // Tier 2: locate the actual iframe / video element and climb to its block wrapper.
    let mediaEl = null;
    for (const sel of MEDIA_SELECTORS) {
      const candidates = safeQueryAll(doc, sel);
      for (const el of candidates) {
        if (isInChromeRegion(el)) continue;
        mediaEl = el;
        break;
      }
      if (mediaEl) break;
    }
    if (!mediaEl) return null;

    let current = mediaEl;
    for (let depth = 0; depth < 6; depth += 1) {
      const parent = current.parentElement;
      if (!parent) break;
      const pTag = getTag(parent);
      if (pTag === 'BODY' || pTag === 'HTML' || pTag === 'MAIN') break;
      if (containsChromeRegion(parent)) break;
      if (hasInfoSignal(parent) || hasSidebarSignal(parent)) break;
      current = parent;
    }

    return current;
  }

  function classifyColumns(kids, win) {
    let infoEl = null;
    let sidebarEl = null;
    const extraEls = [];

    if (!kids || kids.length === 0) {
      return { infoEl, sidebarEl, extraEls };
    }

    // Score each direct child for info vs sidebar.
    const scored = kids.map((el, index) => ({
      el,
      index,
      explicitSidebar: isSidebarExplicit(el),
      infoPreferred: isInfoPreferredOverSidebar(el),
      infoSig: hasInfoSignal(el),
      sideSig: hasSidebarSignal(el),
    }));

    // Pick explicit/preferred info node first.
    const infoCandidate =
      scored.find((s) => s.infoPreferred && !s.explicitSidebar) ||
      scored.find((s) => s.infoSig && !s.sideSig) ||
      scored.find((s) => s.infoPreferred) ||
      scored.find((s) => s.infoSig);

    if (infoCandidate) {
      infoEl = infoCandidate.el;
    }

    // Pick explicit sidebar node (excluding infoEl).
    const sidebarCandidate =
      scored.find((s) => s.el !== infoEl && s.explicitSidebar) ||
      scored.find((s) => s.el !== infoEl && s.sideSig) ||
      (infoEl && kids.length === 2
        ? scored.find((s) => s.el !== infoEl)
        : null);

    if (sidebarCandidate) {
      sidebarEl = sidebarCandidate.el;
    }

    // Fallback when neither matched explicitly, e.g. a plain 2-column body-wrapper.
    if (!infoEl && !sidebarEl && kids.length === 2) {
      infoEl = kids[0];
      sidebarEl = kids[1];
    } else if (!infoEl && sidebarEl && kids.length >= 2) {
      const firstOther = scored.find((s) => s.el !== sidebarEl);
      if (firstOther) infoEl = firstOther.el;
    } else if (!infoEl && kids.length === 1) {
      infoEl = kids[0];
    }

    for (const s of scored) {
      if (s.el !== infoEl && s.el !== sidebarEl && !isIgnoredOrEmpty(s.el, win)) {
        extraEls.push(s.el);
      }
    }

    return { infoEl, sidebarEl, extraEls };
  }

  function classifyBodyChildren(bodyContainer, win) {
    const transparentWrappers = [];
    let container = bodyContainer;

    // Drill through single-child transparent wrapper divs until we see columns.
    for (let depth = 0; depth < 5; depth += 1) {
      const kids = getElementChildren(container).filter((el) => !isIgnoredOrEmpty(el, win));
      if (kids.length !== 1) break;
      const only = kids[0];
      if (
        isSidebarExplicit(only) ||
        safeMatches(
          only,
          '.current-media-wrapper, [class*="current-media-wrapper"], .erc-current-media-info, [class*="current-media-info"]',
        )
      ) {
        break;
      }
      const grandKids = getElementChildren(only).filter((el) => !isIgnoredOrEmpty(el, win));
      if (grandKids.length === 0) break;
      const looksLikeSplitColumns =
        grandKids.some((g) => isSidebarExplicit(g) || hasSidebarSignal(g)) ||
        grandKids.some((g) =>
          safeMatches(g, '.current-media-wrapper, [class*="current-media-wrapper"]'),
        );
      if (hasInfoSignal(only) && !looksLikeSplitColumns) {
        break;
      }
      transparentWrappers.push(only);
      container = only;
    }

    const kids = getElementChildren(container).filter((el) => !isIgnoredOrEmpty(el, win));
    const { infoEl, sidebarEl, extraEls } = classifyColumns(kids, win);
    return { infoEl, sidebarEl, extraEls, transparentWrappers };
  }

  function findPlayerInnerChain(playerEl) {
    if (!playerEl) return [];
    let mediaEl = null;
    for (const sel of MEDIA_SELECTORS) {
      const found = safeQuery(playerEl, sel);
      if (found) {
        mediaEl = found;
        break;
      }
    }
    if (!mediaEl) return [];

    const chain = [];
    let cur = mediaEl;
    while (cur && cur !== playerEl) {
      chain.push(cur);
      cur = cur.parentElement;
    }
    return chain;
  }

  function findLayoutCandidate(playerEl, win) {
    const body = playerEl?.ownerDocument?.body || null;
    const html = playerEl?.ownerDocument?.documentElement || null;

    let hintedMatch = null;
    let structuralMatch = null;

    let ancestor = playerEl.parentElement;
    for (let depth = 0; depth < 8 && ancestor; depth += 1) {
      if (ancestor === body || ancestor === html) break;
      const tag = getTag(ancestor);
      if (CHROME_TAGS.has(tag)) break;
      if (containsChromeRegion(ancestor)) break;

      const playerBranch = getDirectChildContaining(ancestor, playerEl);
      if (!playerBranch) break;

      const siblingKids = getElementChildren(ancestor).filter(
        (el) => el !== playerBranch && !isIgnoredOrEmpty(el, win),
      );

      if (siblingKids.length > 0) {
        const hasBodyInfo = siblingKids.some(
          (el) => safeMatches(el, BODY_WRAPPER_SELECTOR) || hasInfoSignal(el) || hasSidebarSignal(el),
        );

        if (hasBodyInfo) {
          const entry = { root: ancestor, playerBranch, siblingKids };
          if (safeMatches(ancestor, ROOT_SELECTOR_HINT)) {
            hintedMatch = entry;
            break;
          }
          if (!structuralMatch) {
            structuralMatch = entry;
          }
        }
      }

      ancestor = ancestor.parentElement;
    }

    return hintedMatch || structuralMatch;
  }

  function detectWatchLayout(doc, options = {}) {
    const win = options.window || (typeof window !== 'undefined' ? window : null);
    if (!doc) return null;

    const playerEl = findPlayerElement(doc);
    if (!playerEl) return null;

    const candidate = findLayoutCandidate(playerEl, win);
    if (!candidate) return null;

    const { root, playerBranch, siblingKids } = candidate;

    // Identify the body wrapper holding info + sidebar (usually 1st matching sibling).
    let bodyWrapper =
      siblingKids.find((el) => safeMatches(el, BODY_WRAPPER_SELECTOR)) ||
      siblingKids.find((el) => hasInfoSignal(el) && hasSidebarSignal(el)) ||
      null;

    let infoEl = null;
    let sidebarEl = null;
    const contentsEls = [];
    const extraEls = [];

    if (bodyWrapper) {
      contentsEls.push(bodyWrapper);
      const classified = classifyBodyChildren(bodyWrapper, win);
      infoEl = classified.infoEl;
      sidebarEl = classified.sidebarEl;
      contentsEls.push(...classified.transparentWrappers);
      extraEls.push(...classified.extraEls);

      // Any additional siblings of bodyWrapper inside root flow below info.
      for (const sibling of siblingKids) {
        if (sibling === bodyWrapper) continue;
        if (!sidebarEl && hasSidebarSignal(sibling) && !hasInfoSignal(sibling)) {
          sidebarEl = sibling;
        } else if (!infoEl && hasInfoSignal(sibling)) {
          infoEl = sibling;
        } else {
          extraEls.push(sibling);
        }
      }
    } else {
      // Info and sidebar are direct siblings alongside playerBranch inside root.
      const classified = classifyColumns(siblingKids, win);
      infoEl = classified.infoEl;
      sidebarEl = classified.sidebarEl;
      extraEls.push(...classified.extraEls);
    }

    // Need at least one of info or sidebar beside/below the player to reshape.
    if (!infoEl && !sidebarEl) return null;

    const playerShell = playerBranch !== playerEl ? playerBranch : null;

    // Never place an ancestor containing the player into info/sidebar/extra.
    if (infoEl && hasPlayerDescendant(infoEl)) return null;
    if (sidebarEl && hasPlayerDescendant(sidebarEl)) return null;

    const playerInners = findPlayerInnerChain(playerEl);

    return {
      root,
      playerShell,
      player: playerEl,
      playerInners,
      contents: contentsEls.filter(
        (el) => el !== root && el !== playerBranch && el !== playerEl && el !== infoEl && el !== sidebarEl,
      ),
      info: infoEl,
      sidebar: sidebarEl,
      extras: extraEls.filter(
        (el) => el !== infoEl && el !== sidebarEl && el !== playerBranch && el !== playerEl,
      ),
    };
  }

  const api = {
    isWatchPage,
    findPlayerElement,
    detectWatchLayout,
  };

  rootGlobal.CRYouTubeLayoutDetector = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(globalThis);

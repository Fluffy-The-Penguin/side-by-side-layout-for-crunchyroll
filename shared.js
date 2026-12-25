(function initShared(root) {
  'use strict';

  const extApi = globalThis.browser ?? globalThis.chrome ?? null;

  const SIDEBAR_MIN_PX = 300;
  const SIDEBAR_MAX_PX = 460;
  const SIDEBAR_STEP_PX = 10;

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    sidebarWidthPx: 380,
    roundedPlayer: true,
    stickySidebar: true,
    fitAboveFold: true,
  });

  function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
  }

  function normalizeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawWidth = clampNumber(
      src.sidebarWidthPx,
      SIDEBAR_MIN_PX,
      SIDEBAR_MAX_PX,
      DEFAULT_SETTINGS.sidebarWidthPx,
    );
    const snappedWidth =
      Math.round((rawWidth - SIDEBAR_MIN_PX) / SIDEBAR_STEP_PX) * SIDEBAR_STEP_PX +
      SIDEBAR_MIN_PX;

    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_SETTINGS.enabled,
      sidebarWidthPx: Math.min(SIDEBAR_MAX_PX, Math.max(SIDEBAR_MIN_PX, snappedWidth)),
      roundedPlayer:
        typeof src.roundedPlayer === 'boolean'
          ? src.roundedPlayer
          : DEFAULT_SETTINGS.roundedPlayer,
      stickySidebar:
        typeof src.stickySidebar === 'boolean'
          ? src.stickySidebar
          : DEFAULT_SETTINGS.stickySidebar,
      fitAboveFold:
        typeof src.fitAboveFold === 'boolean'
          ? src.fitAboveFold
          : DEFAULT_SETTINGS.fitAboveFold,
    };
  }

  async function loadSettings() {
    if (!extApi?.storage?.local) return { ...DEFAULT_SETTINGS };
    const stored = await extApi.storage.local.get(Object.keys(DEFAULT_SETTINGS));
    return normalizeSettings(stored);
  }

  async function saveSettings(partial) {
    const current = await loadSettings();
    const next = normalizeSettings({ ...current, ...partial });
    if (extApi?.storage?.local) {
      await extApi.storage.local.set(next);
    }
    return next;
  }

  const api = {
    extApi,
    SIDEBAR_MIN_PX,
    SIDEBAR_MAX_PX,
    SIDEBAR_STEP_PX,
    DEFAULT_SETTINGS,
    normalizeSettings,
    loadSettings,
    saveSettings,
  };

  root.CRYouTubeLayoutShared = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(globalThis);

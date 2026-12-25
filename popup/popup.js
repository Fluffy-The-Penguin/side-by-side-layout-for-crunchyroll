/* global CRYouTubeLayoutShared */
(function initPopup() {
  'use strict';

  const {
    extApi,
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
    normalizeSettings,
  } = CRYouTubeLayoutShared;

  const TOGGLE_KEYS = ['enabled', 'fitAboveFold', 'stickySidebar', 'roundedPlayer'];

  function isDefault(settings) {
    return (
      settings.enabled === DEFAULT_SETTINGS.enabled &&
      settings.sidebarWidthPx === DEFAULT_SETTINGS.sidebarWidthPx &&
      settings.roundedPlayer === DEFAULT_SETTINGS.roundedPlayer &&
      settings.stickySidebar === DEFAULT_SETTINGS.stickySidebar &&
      settings.fitAboveFold === DEFAULT_SETTINGS.fitAboveFold
    );
  }

  function render(settings) {
    document.body.classList.toggle('is-paused', !settings.enabled);
    document.getElementById('statusText').textContent = settings.enabled
      ? 'Active'
      : 'Classic layout';

    for (const key of TOGGLE_KEYS) {
      const el = document.getElementById(key);
      if (el) el.checked = Boolean(settings[key]);
    }

    const widthInput = document.getElementById('sidebarWidthPx');
    const widthValue = document.getElementById('sidebarWidthValue');
    if (widthInput) widthInput.value = String(settings.sidebarWidthPx);
    if (widthValue) widthValue.textContent = `${settings.sidebarWidthPx}px`;

    const resetBtn = document.getElementById('resetDefaults');
    if (resetBtn) resetBtn.disabled = isDefault(settings);
  }

  async function init() {
    let settings = await loadSettings();
    render(settings);

    for (const key of TOGGLE_KEYS) {
      const el = document.getElementById(key);
      if (!el) continue;
      el.addEventListener('change', async () => {
        try {
          settings = await saveSettings({ [key]: el.checked });
          render(settings);
        } catch (err) {
          console.error(`[CR Side-by-Side Layout] Failed to save ${key}:`, err);
        }
      });
    }

    const widthInput = document.getElementById('sidebarWidthPx');
    const widthValue = document.getElementById('sidebarWidthValue');
    if (widthInput) {
      widthInput.addEventListener('input', () => {
        const px = Number(widthInput.value);
        if (widthValue) widthValue.textContent = `${px}px`;
      });
      widthInput.addEventListener('change', async () => {
        try {
          settings = await saveSettings({ sidebarWidthPx: Number(widthInput.value) });
          render(settings);
        } catch (err) {
          console.error('[CR Side-by-Side Layout] Failed to save sidebarWidthPx:', err);
        }
      });
    }

    const resetBtn = document.getElementById('resetDefaults');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        try {
          settings = await saveSettings({ ...DEFAULT_SETTINGS });
          render(settings);
        } catch (err) {
          console.error('[CR Side-by-Side Layout] Failed to reset defaults:', err);
        }
      });
    }

    if (extApi?.storage?.onChanged) {
      extApi.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        const patch = {};
        for (const [key, change] of Object.entries(changes)) {
          patch[key] = change.newValue;
        }
        settings = normalizeSettings({ ...settings, ...patch });
        render(settings);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();

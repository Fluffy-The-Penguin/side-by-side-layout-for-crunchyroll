# Side-by-Side Layout for Crunchyroll (Firefox & Chrome)

A lightweight, privacy-first Manifest V3 extension for Firefox and Chrome that reshapes Crunchyroll's `/watch/` page into a side-by-side layout — placing the 16:9 video player on the left, episode details right beneath it, and **Next / Previous Episode** along the right rail.

*(Unofficial extension — not affiliated with or endorsed by Crunchyroll.)*

- Keeps Crunchyroll's native dark theme, header, fonts, and player controls unchanged.
- Never moves or reloads the video iframe or `<video>` element (uses CSS Grid + `display: contents`).
- Only activates on Crunchyroll `/watch/` pages and safely resets in fullscreen mode and narrow split windows.
- Compatible with Crunchyroll Auto Skip (`data-cr-auto-skip-ui` overlays are ignored).
- Zero external dependencies and zero network requests (`data_collection_permissions.required: ["none"]`).

## Popup Controls

- **Enable toggle** — switch instantly between YouTube layout and Crunchyroll's default layout.
- **Sidebar width** (`300px`–`460px`, default `380px`).
- **Fit title above fold** — scales the 16:9 player smoothly to keep episode info visible below it on shorter screens.
- **Keep sidebar visible** — pins the Next / Previous Episode rail while scrolling through episode info.
- **Rounded player** — toggles subtle YouTube-style `12px` corners on the video player.

## Load in Firefox (temporary install)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `manifest.json` inside `crunchyroll-youtube-layout/` (or `dist/side-by-side-layout-for-crunchyroll-firefox.zip`).
4. Open any Crunchyroll episode page to see the layout immediately.

## Load in Chrome (unpacked)

1. Open Chrome and go to `chrome://extensions`.
2. Toggle **Developer mode** on (top-right).
3. Click **Load unpacked**.
4. Select the `crunchyroll-youtube-layout/dist/chrome/` folder.
5. Open any Crunchyroll episode page to see the layout immediately.

## Package for signing / store upload

```powershell
node scripts/package.mjs
```

Builds all three outputs from the same source files:
- `dist/side-by-side-layout-for-crunchyroll-firefox.zip` — Firefox archive with POSIX forward-slash paths, ready for signing on [addons.mozilla.org](https://addons.mozilla.org/developers/).
- `dist/chrome/` — Chrome unpacked directory (no Firefox-only `browser_specific_settings` key, `minimum_chrome_version: "108"`).
- `dist/side-by-side-layout-for-crunchyroll-chrome.zip` — Chrome archive ready for Chrome Web Store upload or sharing.

Store listing copy, permissions justifications, and the privacy policy live in `CHROMEWEBSTORE.md` and `PRIVACY.md`.

## Links

- **Privacy Policy**: [PRIVACY.md](https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/blob/main/PRIVACY.md)
- **Releases (Chrome & Firefox zips)**: [Latest release](https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/releases)
- **Support / Bugs**: [GitHub Issues](https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/issues) or `thepenguinfluffy@gmail.com`

## Run tests

```powershell
node --test tests/layout-detector.test.mjs
```

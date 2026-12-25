# Chrome Web Store & Firefox Add-ons Listing — Side-by-Side Layout for Crunchyroll

> Last Updated: 2026-12-25

## Store Listing

**Extension Name** [REQUIRED]
Side-by-Side Layout for Crunchyroll

**Short Description** [REQUIRED]
Reshapes Crunchyroll watch pages with the video player on the left, episode info below, and Next/Previous Episodes on the right.

**Detailed Description** [REQUIRED]
Give Crunchyroll episode pages a cleaner, side-by-side viewing layout that keeps the video player, episode details, and upcoming episodes all easy to reach without endless scrolling.

FEATURES
• Side-by-side watch layout — places the 16:9 video player on the left, episode title and details directly underneath, and Next/Previous Episode cards along the right column.
• Keeps Crunchyroll's own look — preserves the native dark theme, header, fonts, ratings, and video player controls with no visual clutter.
• Adjustable sidebar width — fine-tune the right column between 300px and 460px directly from the toolbar popup.
• Fit title above the fold — optionally scales the player so the episode title and details stay visible right below it on shorter laptop screens.
• Pinned sidebar option — keeps Next and Previous Episodes within reach while scrolling through episode info or comments.
• Rounded player corners — toggle subtle rounded corners on or off anytime.
• Instant on/off switch — flip back to Crunchyroll's classic full-width layout without reloading the episode or interrupting playback.
• Automatic safeguards — leaves home, browse, and series pages untouched, resets cleanly in fullscreen mode, handles standalone movies without a sidebar, and stacks neatly in narrow split windows.

HOW TO USE
1. Install the extension and pin it to your toolbar if you like quick access.
2. Open any Crunchyroll episode watch page — the side-by-side layout applies automatically.
3. Click the extension icon anytime to toggle it on/off, adjust sidebar width, or tweak layout options.

PRIVACY
This extension collects no personal data, browsing history, or analytics and makes zero network requests. Your layout settings are stored only on your device. It does not touch video streams, playback requests, subtitles, ads, or accounts.

PERMISSIONS
• Storage — saves your chosen sidebar width and toggle preferences locally on your device.
• Access to Crunchyroll sites (crunchyroll.com, www.crunchyroll.com, beta.crunchyroll.com) — rearranges the layout on episode watch pages only. No other websites are accessed.

SUPPORT
Questions, bugs, or layout tweak suggestions? Open an issue at https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/issues or email thepenguinfluffy@gmail.com.

Version 1.0.0 — Initial public release for Chrome and Firefox.

**Category** [REQUIRED]
Productivity (or Entertainment / Fun on Chrome Web Store; Appearance / Tabs & UI on Firefox Add-ons)

**Single Purpose** [REQUIRED]
Rearranges Crunchyroll episode watch pages into a side-by-side layout with customizable player and sidebar options.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Optional | Open the extension popup beside the watch page |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Optional | Before vs. after comparison (`1280×800`) |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/small-promo-440x280.png` |
| Marquee Promo Tile | 1400×560 | ⬜ Optional | — |

### Screenshot Notes
- Chrome Web Store requires **at least 1 screenshot** at exact `1280×800` or `640×400` pixels (PNG or JPEG, 24-bit, no alpha channel).
- Tip: Resize your browser window to `1280×800`, open a Crunchyroll `/watch/` page with the extension active (pause on a neutral/title frame or dark frame), and capture the viewport. Optionally open the popup in Screenshot 2 so reviewers and users see the customization options.
- Note: Do not reuse raw screenshots showing third-party anime frames unless you have permission or keep video playback frames unobtrusive; avoid adding fake UI elements.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores the user's five local layout preferences (enabled state, sidebar width, fit above fold, sticky sidebar, and rounded corners) on their device so settings persist across browser sessions and apply live to open tabs. |
| `https://www.crunchyroll.com/*` | content_scripts match | Applies the side-by-side watch page layout CSS and marks the watch page structural regions on Crunchyroll episode pages. Never runs inside the embedded video player frame and makes no network requests. |
| `https://crunchyroll.com/*` | content_scripts match | Same layout styling for visitors accessing Crunchyroll via the apex domain. |
| `https://beta.crunchyroll.com/*` | content_scripts match | Same layout styling for visitors using Crunchyroll's beta web domain. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | — | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | No | No | — | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/blob/main/PRIVACY.md

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
FLUFFY

**Contact Email** [REQUIRED]
thepenguinfluffy@gmail.com

**Support URL / Email** [RECOMMENDED]
https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll/issues (or thepenguinfluffy@gmail.com)

**Homepage URL** [RECOMMENDED]
https://github.com/Fluffy-The-Penguin/side-by-side-layout-for-crunchyroll

## Store Packages to Upload

| Store | Package File | Notes |
|-------|-------------|-------|
| Chrome Web Store | `dist/side-by-side-layout-for-crunchyroll-chrome.zip` | 11 files, no `browser_specific_settings`, `minimum_chrome_version: "108"`, icons `16`/`48`/`128` |
| Firefox Add-ons (AMO) | `dist/side-by-side-layout-for-crunchyroll-firefox.zip` | 12 files, includes `browser_specific_settings.gecko` with `data_collection_permissions.required: ["none"]` and `icon-96.png` |

### Firefox Add-ons (AMO) Submission Checklist
- Upload `dist/side-by-side-layout-for-crunchyroll-firefox.zip` at https://addons.mozilla.org/developers/
- Choose **On this site** (public listing) or **On your own** (self-distributed signed `.xpi`).
- Source code upload is **not** required because the code is plain, readable, unminified JavaScript with zero build step/bundling.
- AMO automatically detects `data_collection_permissions.required: ["none"]` from `manifest.json`.
- Category suggestion on AMO: **Appearance**.
- Attach at least 1 screenshot showing the watch page layout and/or popup.
- Note in listing that this is an unofficial fan-made extension not affiliated with Crunchyroll.

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.1 | 2026-12-25 | Version bump for Firefox Add-ons (AMO) public listing alongside existing self-distributed 1.0.0. | Draft |
| 1.0.0 | 2026-12-25 | Initial release renamed to Side-by-Side Layout for Crunchyroll; Chrome + Firefox MV3 builds, fullscreen fix, 128-char store description, zero-permission-creep local storage. | Submitted (Chrome) |

## Review Notes

### Known Issues / Limitations
- Unofficial extension — not affiliated with, endorsed by, or sponsored by Crunchyroll. Add a brief disclaimer line on the store listing if helpful.
- Only affects `/watch/` episode pages; home, browse, and series pages remain unchanged.
- Relies on Crunchyroll's current watch page layout structure; if Crunchyroll ships a major redesign, a patch update may be needed.
- Does not ship with remote code or obfuscated files; all JS/CSS is plain and directly inspectable.

### Rejection History
None yet.

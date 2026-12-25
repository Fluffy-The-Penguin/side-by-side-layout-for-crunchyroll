// Packages the runtime extension files for both Firefox and Chrome
// using POSIX forward-slash entry names.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const CHROME_DIR = path.join(DIST_DIR, 'chrome');
const FIREFOX_ZIP = path.join(DIST_DIR, 'side-by-side-layout-for-crunchyroll-firefox.zip');
const CHROME_ZIP = path.join(DIST_DIR, 'side-by-side-layout-for-crunchyroll-chrome.zip');

const COMMON_FILES = [
  'shared.js',
  'layout-detector.js',
  'content.css',
  'content.js',
  'popup/popup.html',
  'popup/popup.css',
  'popup/popup.js',
  'icons/icon-16.png',
  'icons/icon-48.png',
  'icons/icon-128.png',
];

const FIREFOX_FILES = [
  'manifest.json',
  ...COMMON_FILES,
  'icons/icon-96.png',
];

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  return { dosDate, dosTime };
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const data = entry.data;
    const crc = crc32(data);
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = compressed.length < data.length;
    const payload = useDeflate ? compressed : data;
    const method = useDeflate ? 8 : 0;
    const { dosDate, dosTime } = dosDateTime(entry.mtime);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function readEntry(relPath) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing required runtime file: ${relPath}`);
  }
  const stat = fs.statSync(absPath);
  return {
    name: relPath,
    data: fs.readFileSync(absPath),
    mtime: stat.mtime,
  };
}

function buildChromeManifest() {
  const manifestPath = path.join(ROOT, 'manifest.json');
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const chromeManifest = { ...raw };
  delete chromeManifest.browser_specific_settings;
  chromeManifest.minimum_chrome_version = '108';

  if (chromeManifest.icons) {
    chromeManifest.icons = { ...chromeManifest.icons };
    delete chromeManifest.icons['96'];
  }
  if (chromeManifest.action?.default_icon) {
    chromeManifest.action = {
      ...chromeManifest.action,
      default_icon: { ...chromeManifest.action.default_icon },
    };
    delete chromeManifest.action.default_icon['96'];
  }
  return JSON.stringify(chromeManifest, null, 2) + '\n';
}

fs.mkdirSync(DIST_DIR, { recursive: true });
for (const stale of ['crunchyroll-youtube-layout.zip', 'crunchyroll-youtube-layout-chrome.zip']) {
  fs.rmSync(path.join(DIST_DIR, stale), { force: true });
}

// 1. Firefox archive
const firefoxEntries = FIREFOX_FILES.map(readEntry);
const firefoxZipBuf = buildZip(firefoxEntries);
fs.writeFileSync(FIREFOX_ZIP, firefoxZipBuf);
console.log(`Packaged ${firefoxEntries.length} files (Firefox) -> ${FIREFOX_ZIP} (${firefoxZipBuf.length} bytes)`);

// 2. Chrome unpacked folder + archive (no browser_specific_settings warning)
fs.rmSync(CHROME_DIR, { recursive: true, force: true });
fs.mkdirSync(CHROME_DIR, { recursive: true });

const chromeManifestBuf = Buffer.from(buildChromeManifest(), 'utf8');
const chromeManifestMtime = fs.statSync(path.join(ROOT, 'manifest.json')).mtime;
fs.writeFileSync(path.join(CHROME_DIR, 'manifest.json'), chromeManifestBuf);

const chromeEntries = [
  { name: 'manifest.json', data: chromeManifestBuf, mtime: chromeManifestMtime },
  ...COMMON_FILES.map(readEntry),
];

for (const entry of chromeEntries) {
  if (entry.name === 'manifest.json') continue;
  const outPath = path.join(CHROME_DIR, ...entry.name.split('/'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, entry.data);
}

const chromeZipBuf = buildZip(chromeEntries);
fs.writeFileSync(CHROME_ZIP, chromeZipBuf);
console.log(`Built unpacked Chrome folder -> ${CHROME_DIR}`);
console.log(`Packaged ${chromeEntries.length} files (Chrome) -> ${CHROME_ZIP} (${chromeZipBuf.length} bytes)`);

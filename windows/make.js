// Pure-Windows (no WSL) version: Obsidian folder/file -> single PDF.
// Deps: markdown-it + puppeteer-core (drives your installed Chrome/Edge).
// Bookmarks come from Chrome's generateDocumentOutline -> no Python needed.
//
// Usage:  node make.js "<folder-or-md-file>" [output.pdf]
//         set CHROME_BIN=... to override browser; LEAD=/HUB= to override order.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { pathToFileURL } = require('url');
const MarkdownIt = require('markdown-it');

// when bundled by pkg, __dirname is a read-only virtual path; use the real exe dir
const APP_DIR = process.pkg ? path.dirname(process.execPath) : __dirname;

const SRC = process.argv[2];
const OUT_ARG = process.argv.find((a, i) => i >= 3 && !a.startsWith('--'));
const HTML_ONLY = process.argv.includes('--html-only');
if (!SRC) { console.error('usage: node make.js "<folder-or-md-file>" [output.pdf]'); process.exit(1); }

// ---- collect notes ----
const st = fs.statSync(SRC);
let SRC_DIR, fileList;
if (st.isDirectory()) { SRC_DIR = path.resolve(SRC); fileList = fs.readdirSync(SRC_DIR).filter(f => f.endsWith('.md')); }
else { SRC_DIR = path.dirname(path.resolve(SRC)); fileList = [path.basename(SRC)]; }
if (!fileList.length) { console.error(`no .md files in ${SRC_DIR}`); process.exit(1); }

const notes = {};
for (const f of fileList) notes[f.replace(/\.md$/, '')] = fs.readFileSync(path.join(SRC_DIR, f), 'utf8');
const exists = n => Object.prototype.hasOwnProperty.call(notes, n);
const md = new MarkdownIt({ html: true, linkify: true, breaks: false });

const normTarget = t => t.split('|')[0].split('#')[0].trim();
function outLinks(raw) {
  const out = []; const re = /(!?)\[\[([^\]]+)\]\]/g; let m;
  while ((m = re.exec(raw))) { if (m[1] === '!') continue; const t = normTarget(m[2]); if (exists(t)) out.push(t); }
  return out;
}

// ---- ordering: LEAD (overview-like) first, DFS via HUB (most links), then leftovers ----
const names = Object.keys(notes).sort();
let HUB = process.env.HUB || null;
if (!HUB) { let best = -1; for (const n of names) { const c = outLinks(notes[n]).length; if (c > best) { best = c; HUB = n; } } }
let LEAD = process.env.LEAD || names.find(n => /綜覽|總覽|overview|index|readme/i.test(n)) || null;

const order = []; const seen = new Set();
function visit(n) { if (!exists(n) || seen.has(n)) return; seen.add(n); order.push(n); for (const x of outLinks(notes[n])) visit(x); }
if (LEAD && exists(LEAD)) visit(LEAD);
if (HUB) visit(HUB);
for (const n of names) visit(n);

const idOf = {}; order.forEach((n, i) => { idOf[n] = `note-${i}`; });

// ---- Obsidian syntax -> markdown/html ----
function transform(raw) {
  raw = raw.replace(/!\[\[([^\]]+)\]\]/g, (_, inner) => {
    const file = inner.split('|')[0].trim();
    return `<img class="embed" src="${pathToFileURL(path.join(SRC_DIR, file)).href}" alt="${file}">`;
  });
  raw = raw.replace(/\[\[([^\]]+)\]\]/g, (_, inner) => {
    const parts = inner.split('|'); const tgt = normTarget(parts[0]); const alias = (parts[1] || parts[0]).trim();
    return exists(tgt) ? `[${alias}](#${idOf[tgt]})` : alias;
  });
  raw = raw.replace(/^>\s*\[!(\w+)\]([+-]?)\s*(.*)$/gm,
    (_, type, _f, title) => `> <span class="callout-tag callout-${type.toLowerCase()}">${type.toUpperCase()}</span> ${title}`);
  return raw;
}

const sections = order.map(n => `<section class="note" id="${idOf[n]}">
  <div class="note-name">📄 ${n}</div>
  ${md.render(transform(notes[n]))}
</section>`).join('\n');
const toc = order.map(n => `<li><a href="#${idOf[n]}">${n}</a></li>`).join('\n');

const doc = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<style>
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
body { font-family: "Microsoft JhengHei","Microsoft YaHei",sans-serif; font-size: 11pt; line-height: 1.7; color: #1a1a1a; }
h1 { font-size: 19pt; border-bottom: 2px solid #444; padding-bottom: 4px; }
h2 { font-size: 15pt; margin-top: 1.2em; }
h3 { font-size: 13pt; }
a { color: #1558b0; text-decoration: none; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 10pt; }
th, td { border: 1px solid #bbb; padding: 5px 8px; vertical-align: top; }
th { background: #f0f0f0; }
img.embed { max-width: 100%; height: auto; margin: 8px 0; border: 1px solid #ddd; }
code { background: #f4f4f4; padding: 1px 4px; border-radius: 3px; font-size: 0.92em; }
pre { background: #f6f8fa; padding: 10px; border-radius: 6px; overflow-x: auto; }
blockquote { border-left: 4px solid #cbd5e1; margin: 8px 0; padding: 2px 12px; color: #444; background:#f8fafc; }
hr { border: none; border-top: 1px solid #ddd; margin: 14px 0; }
.callout-tag { font-weight: 700; font-size: .8em; padding: 1px 6px; border-radius: 4px; background:#e0ecff; color:#1558b0; }
.note { page-break-before: always; }
.note:first-of-type { page-break-before: avoid; }
.note-name { font-size: 8pt; color: #888; margin-bottom: 6px; }
#toc { page-break-after: always; }
#toc h1 { border:none; }
#toc ol { line-height: 2; }
#toc a { color:#1558b0; text-decoration: underline; }
</style></head><body>
<nav id="toc"><h1>目錄</h1><ol>${toc}</ol></nav>
${sections}
</body></html>`;

const HTML = path.join(os.tmpdir(), 'md2pdf_combined.html'); // always writable
fs.writeFileSync(HTML, doc, 'utf8');
console.log(`notes: ${order.length}`);
if (HTML_ONLY) { console.log('html-only:', HTML); process.exit(0); }

// ---- locate Chrome/Edge on Windows ----
function findChrome() {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const pf = process.env['PROGRAMFILES'] || 'C:\\Program Files';
  const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
  const lad = process.env['LOCALAPPDATA'] || path.join(os.homedir(), 'AppData', 'Local');
  const cands = [
    path.join(pf, 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(pf86, 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(lad, 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(pf, 'Microsoft\\Edge\\Application\\msedge.exe'),
    path.join(pf86, 'Microsoft\\Edge\\Application\\msedge.exe'),
  ];
  return cands.find(p => fs.existsSync(p));
}

(async () => {
  const exe = findChrome();
  if (!exe) { console.error('No Chrome/Edge found. Set CHROME_BIN=C:\\path\\to\\chrome.exe'); process.exit(1); }
  let puppeteer;
  try { puppeteer = require('puppeteer-core'); }
  catch { console.error('Missing dep. Run:  npm install'); process.exit(1); }

  const base = (st.isDirectory() ? path.basename(SRC_DIR) : path.basename(SRC).replace(/\.md$/, ''));
  const out = path.resolve(OUT_ARG || path.join(APP_DIR, 'output', base + '.pdf'));
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const browser = await puppeteer.launch({ executablePath: exe, headless: true });
  const page = await browser.newPage();
  await page.goto(pathToFileURL(HTML).href, { waitUntil: 'networkidle0', timeout: 120000 });
  await page.pdf({
    path: out, printBackground: true, preferCSSPageSize: true,
    outline: true,   // generateDocumentOutline -> PDF bookmarks from headings
    tagged: true,
  });
  await browser.close();
  console.log('PDF:', out);
})().catch(e => { console.error(e.message || e); process.exit(1); });

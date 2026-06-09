// Obsidian folder -> single HTML (with in-doc jump links) -> PDF via Windows Chrome.
// Internal [[note]] links become <a href="#note-N"> which Chrome turns into PDF GoTo links.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const MarkdownIt = require('markdown-it');

// ---- config ----
// arg = a folder (all *.md in it) OR a single .md file. Required.
const SRC = process.argv[2];
if (!SRC) { console.error('usage: node build.js <folder-or-md-file>'); process.exit(1); }
const st = fs.statSync(SRC); // throws if path is wrong -> clear error
let SRC_DIR, fileList;
if (st.isDirectory()) {
  SRC_DIR = path.resolve(SRC);
  fileList = fs.readdirSync(SRC_DIR).filter(f => f.endsWith('.md'));
} else {
  SRC_DIR = path.dirname(path.resolve(SRC));
  fileList = [path.basename(SRC)];
}
if (!fileList.length) { console.error(`no .md files in ${SRC_DIR}`); process.exit(1); }
// Windows file:// base for images (Chrome runs on Windows -> needs Windows paths)
const winDir = execSync(`wslpath -m ${JSON.stringify(SRC_DIR)}`).toString().trim();
const WIN_URL_DIR = 'file:///' + winDir.replace(/\/?$/, '/');
const OUT_HTML = path.join(__dirname, 'combined.html');

const md = new MarkdownIt({ html: true, linkify: true, breaks: false });

// ---- load notes ----
const notes = {}; // name(no ext) -> {name, raw}
for (const f of fileList) {
  const name = f.replace(/\.md$/, '');
  notes[name] = { name, raw: fs.readFileSync(path.join(SRC_DIR, f), 'utf8') };
}
const exists = n => Object.prototype.hasOwnProperty.call(notes, n);

// normalize a wikilink target to a note name
function normTarget(t) {
  return t.split('|')[0].split('#')[0].trim();
}

// extract outgoing note links in order of appearance (excludes image embeds)
function outLinks(raw) {
  const out = [];
  const re = /(!?)\[\[([^\]]+)\]\]/g; let m;
  while ((m = re.exec(raw))) {
    if (m[1] === '!') continue;            // image embed
    const tgt = normTarget(m[2]);
    if (exists(tgt)) out.push(tgt);
  }
  return out;
}

// ---- pick LEAD (overview-like, placed first) and HUB (most outgoing links) ----
// override with env: LEAD="note name" HUB="note name"
const names = Object.keys(notes).sort();
let HUB = process.env.HUB || null;
if (!HUB) { let best = -1; for (const n of names) { const c = outLinks(notes[n].raw).length; if (c > best) { best = c; HUB = n; } } }
let LEAD = process.env.LEAD || names.find(n => /綜覽|總覽|overview|index|readme/i.test(n)) || null;

// ---- ordering: LEAD first, then DFS following HUB's link order, then leftovers ----
const order = [];
const seen = new Set();
function visit(name) {
  if (!exists(name) || seen.has(name)) return;
  seen.add(name); order.push(name);
  for (const nx of outLinks(notes[name].raw)) visit(nx);
}
if (LEAD && exists(LEAD)) visit(LEAD);
if (HUB) visit(HUB);
for (const name of names) visit(name); // leftovers, stable a-z

// assign anchor ids
const idOf = {};
order.forEach((name, i) => { idOf[name] = `note-${i}`; });

// ---- transform Obsidian syntax -> markdown/html before parsing ----
function transform(raw) {
  // images: ![[file.png|size]] -> <img>
  raw = raw.replace(/!\[\[([^\]]+)\]\]/g, (_, inner) => {
    const file = inner.split('|')[0].trim();
    const url = encodeURI(WIN_URL_DIR + file);
    return `<img class="embed" src="${url}" alt="${file}">`;
  });
  // links: [[target|alias]] -> [alias](#id) if known, else plain alias text
  raw = raw.replace(/\[\[([^\]]+)\]\]/g, (_, inner) => {
    const parts = inner.split('|');
    const tgt = normTarget(parts[0]);
    const alias = (parts[1] || parts[0]).trim();
    if (exists(tgt)) return `[${alias}](#${idOf[tgt]})`;
    return alias; // dangling link -> just show text
  });
  // callouts: > [!type] title  -> styled blockquote
  raw = raw.replace(/^>\s*\[!(\w+)\]([+-]?)\s*(.*)$/gm,
    (_, type, _f, title) => `> <span class="callout-tag callout-${type.toLowerCase()}">${type.toUpperCase()}</span> ${title}`);
  return raw;
}

// ---- build HTML ----
const sections = order.map((name, i) => {
  const html = md.render(transform(notes[name].raw));
  // .bm marker = invisible, text-extractable anchor used by add_bookmarks.py to locate page
  return `<section class="note" id="${idOf[name]}">
  <div class="note-name">📄 ${name}<span class="bm">@@NM${i}@@</span></div>
  ${html}
</section>`;
}).join('\n');

const toc = order.map(name =>
  `<li><a href="#${idOf[name]}">${name}</a></li>`).join('\n');

const doc = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<style>
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
body { font-family: "Microsoft JhengHei","Microsoft YaHei",sans-serif;
       font-size: 11pt; line-height: 1.7; color: #1a1a1a; }
h1 { font-size: 19pt; border-bottom: 2px solid #444; padding-bottom: 4px; }
h2 { font-size: 15pt; margin-top: 1.2em; }
h3 { font-size: 13pt; }
a { color: #1558b0; text-decoration: none; }
a:hover { text-decoration: underline; }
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
.bm { color:#fff; font-size:1px; }
#toc { page-break-after: always; }
#toc h1 { border:none; }
#toc ol { line-height: 2; }
#toc a { color:#1558b0; text-decoration: underline; }
</style></head><body>
<nav id="toc"><h1>目錄</h1><ol>${toc}</ol></nav>
${sections}
</body></html>`;

fs.writeFileSync(OUT_HTML, doc, 'utf8');
fs.writeFileSync(path.join(__dirname, 'order.json'),
  JSON.stringify(order.map((name, i) => ({ i, name })), null, 0), 'utf8');
console.log(`notes: ${order.length}, html: ${OUT_HTML}`);
console.log('order:', order.join(' | '));

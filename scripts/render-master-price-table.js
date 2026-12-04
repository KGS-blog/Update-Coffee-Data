#!/usr/bin/env node
/**
 * Render "Harga Kopi Terkini" dari master data snapshot
 * (data/master_harga_terkini.json, diekspor bulanan dari master DB).
 *
 * Snapshot sudah difilter di sisi ekspor: hanya kemasan 1 kg,
 * minimum 30 listing per segmen setelah pangkas outlier ±20%,
 * jenis/bentuk "tidak disebut/belum jelas" dibuang, proses kosong
 * diberi label "Unspecified".
 *
 * UI: kartu per jenis (Arabika/Robusta/dst) berisi dua panel
 * Green bean & Roasted bean; tiap panel berisi baris proses
 * dengan median harga per kg. Tanpa timestamp per baris.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SNAPSHOT = path.join(ROOT, 'data', 'master_harga_terkini.json');
if (!fs.existsSync(SNAPSHOT)) {
  console.log('master_harga_terkini.json tidak ada — chart bulanan tetap dipakai.');
  process.exit(0);
}
const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
const rows = (Array.isArray(snapshot.segmen) ? snapshot.segmen : [])
  .filter(r => r.ukuran === '1 kg' && r.harga_per_kg > 0);
if (!rows.length) {
  console.log('Snapshot master kosong — chart bulanan tetap dipakai.');
  process.exit(0);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const idr = v => `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(v)}`;

const JENIS_ORDER = ['Arabika', 'Robusta', 'Blend', 'Liberika', 'Ekselsa'];
const BENTUK_ORDER = ['Green bean', 'Roasted bean', 'Bubuk', 'Instan/kemasan'];
const BENTUK_LABEL = { 'Green bean': 'Green bean', 'Roasted bean': 'Roasted bean', 'Bubuk': 'Bubuk', 'Instan/kemasan': 'Instan' };
const PROSES_ORDER = ['Washed', 'Full wash', 'Semi-washed', 'Natural', 'Honey', 'Wine', 'Anaerobik', 'Giling basah', 'Monsooned', 'Espresso', 'Unspecified'];

const byJenis = new Map();
for (const r of rows) {
  if (!byJenis.has(r.jenis)) byJenis.set(r.jenis, []);
  byJenis.get(r.jenis).push(r);
}
const jenisList = [...byJenis.keys()].sort((a, b) =>
  (JENIS_ORDER.indexOf(a) === -1 ? 99 : JENIS_ORDER.indexOf(a)) - (JENIS_ORDER.indexOf(b) === -1 ? 99 : JENIS_ORDER.indexOf(b)));

const prosesSort = p => { const i = PROSES_ORDER.indexOf(p); return i === -1 ? 50 : i; };
const bentukSort = b => { const i = BENTUK_ORDER.indexOf(b); return i === -1 ? 50 : i; };

const cards = jenisList.map(jenis => {
  const items = byJenis.get(jenis);
  const byBentuk = new Map();
  for (const r of items) {
    if (!byBentuk.has(r.bentuk)) byBentuk.set(r.bentuk, []);
    byBentuk.get(r.bentuk).push(r);
  }
  const panels = [...byBentuk.keys()].sort((a, b) => bentukSort(a) - bentukSort(b)).map(bentuk => {
    const procs = byBentuk.get(bentuk).sort((a, b) => prosesSort(a.proses) - prosesSort(b.proses));
    const lis = procs.map(r => `<li class="master-price-row${r.proses === 'Unspecified' ? ' is-unspecified' : ''}">
      <span class="master-price-proses">${esc(r.proses)}</span>
      <span class="master-price-value"><strong>${idr(r.harga_per_kg)}</strong><small>/kg · n=${r.jumlah_produk}</small></span>
    </li>`).join('');
    return `<div class="master-price-panel">
      <h3 class="master-price-bentuk">${esc(BENTUK_LABEL[bentuk] || bentuk)}</h3>
      <ul class="master-price-list">${lis}</ul>
    </div>`;
  }).join('');
  const totalN = items.reduce((n, r) => n + r.jumlah_produk, 0);
  return `<section class="master-price-card" aria-label="Harga ${esc(jenis)} per kg, kemasan 1 kg">
    <header class="master-price-card-head"><h3>${esc(jenis)}</h3><span class="master-price-card-meta">${items.length} segmen · ${totalN.toLocaleString('id-ID')} listing · kemasan 1 kg</span></header>
    <div class="master-price-panels">${panels}</div>
  </section>`;
}).join('');

const css = `<style>
.master-price-grid{display:grid;gap:18px;margin:14px 0 6px}
.master-price-card{background:#fff;border:1px solid var(--line);border-top:3px solid var(--coffee);padding:18px 20px}
.master-price-card-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.master-price-card-head h3{font:700 22px/1.2 "Playfair Display",serif;margin:0;color:var(--coffee)}
.master-price-card-meta{color:var(--muted);font-size:11px}
.master-price-panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}
.master-price-panel{border:1px solid var(--line);background:var(--paper);padding:14px 16px}
.master-price-bentuk{font:700 15px/1.3 "Playfair Display",serif;margin:0 0 10px;color:var(--coffee);letter-spacing:.02em}
.master-price-list{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.master-price-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 0;border-bottom:1px dashed var(--line)}
.master-price-row:last-child{border-bottom:0}
.master-price-row.is-unspecified .master-price-proses{color:var(--muted);font-style:italic}
.master-price-proses{font-size:13px;color:#3c3833}
.master-price-value{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.master-price-value strong{font-size:17px;font-variant-numeric:tabular-nums;color:var(--coffee)}
.master-price-value small{color:var(--muted);font-size:10px}
@media(max-width:600px){.master-price-card{padding:14px 12px}.master-price-value strong{font-size:15px}}
</style>`;

const tableHtml = `${css}<div class="master-price-grid">${cards}</div>
<p class="price-method-note"><span class="id-copy">Median dihitung dari ${rows.reduce((n, r) => n + r.jumlah_produk, 0).toLocaleString('id-ID')} listing produk kopi kemasan 1 kg pada ${rows.length.toLocaleString('id-ID')} segmen di master data harga (listing publik, marketplace, dan catatan lapangan). Hanya segmen dengan minimal 30 listing yang ditampilkan; harga di luar median ±20% dibuang sebagai outlier, dan proses yang tidak disebutkan diberi label “Unspecified”. Angka ini adalah median segmen, bukan harga satu produk, transaksi, atau harga tingkat petani.</span><span class="en-copy">Medians are computed from ${rows.reduce((n, r) => n + r.jumlah_produk, 0).toLocaleString('id-ID')} coffee listings in 1 kg packs across ${rows.length.toLocaleString('id-ID')} segments in the master price database (public listings, marketplaces, and field records). Only segments with at least 30 listings are shown; prices outside ±20% of the median are dropped as outliers, and unlisted processes are labeled “Unspecified”. Each figure is a segment median — not a single-product price, transaction, or farm-gate price.</span></p>`;

const screenHtml = `<details class="price-screening"><summary><span class="id-copy">Cakupan dan metode data harga</span><span class="en-copy">Price data coverage and method</span></summary><p><span class="id-copy">Kartu ini menampilkan median harga per kg untuk kemasan 1 kg, dikelompokkan per jenis kopi (Arabika, Robusta, dst), bentuk biji (Green bean, Roasted bean), dan proses (Washed, Natural, Honey, Wine, dst). Hanya segmen dengan minimal 30 listing setelah pembuangan outlier (harga di luar median ±20%) yang ditampilkan; jenis atau bentuk yang tidak jelas tidak dihitung, dan proses yang tidak disebutkan diberi label “Unspecified”. Sumber mencakup listing publik, marketplace (Tokopedia/Shopee), catatan lapangan/OCR, dan data terkurasi; listing duplikat digabung dan data USD tidak dikonversi.</span><span class="en-copy">These cards show median price per kg for 1 kg packs, grouped by coffee type (Arabica, Robusta, etc.), bean form (green bean, roasted bean), and process (Washed, Natural, Honey, Wine, etc.). Only segments with at least 30 listings after outlier removal (prices outside ±20% of the median) are shown; unclear types or forms are excluded, and unlisted processes are labeled “Unspecified”. Sources include public listings, marketplaces (Tokopedia/Shopee), field/OCR records, and curated data; duplicates are merged and USD data are not converted.</span></p></details>`;

const rawUpdated = Date.parse(snapshot.generated_at || '');
const updatedAt = Number.isNaN(rawUpdated)
  ? ''
  : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(rawUpdated) + ' WIB';
const totalProduk = rows.reduce((n, r) => n + r.jumlah_produk, 0);

const replaceRegion = (html, name, value) => {
  const start = `<!-- ${name}_START -->`, end = `<!-- ${name}_END -->`;
  const expression = new RegExp(`${start}[\\s\\S]*?${end}`, 'g');
  if (!html.includes(start) || !html.includes(end)) throw new Error(`Missing ${name} markers.`);
  return html.replace(expression, `${start}${value}${end}`);
};

for (const filename of ['index.html', 'kabar-kopi.html']) {
  const filePath = path.join(ROOT, filename);
  let html = fs.readFileSync(filePath, 'utf8');
  html = replaceRegion(html, 'PRICE_CHART', tableHtml);
  html = replaceRegion(html, 'PRICE_SCREENING', screenHtml);
  html = replaceRegion(html, 'PRICE_COUNT', `${totalProduk.toLocaleString('id-ID')} listing 1 kg dalam ${rows.length.toLocaleString('id-ID')} segmen`);
  if (updatedAt) html = replaceRegion(html, 'PRICE_UPDATED', updatedAt);
  fs.writeFileSync(filePath, html);
}
console.log(`Kartu harga master: ${rows.length} segmen, ${totalProduk} listing.`);

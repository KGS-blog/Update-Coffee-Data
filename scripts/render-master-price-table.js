#!/usr/bin/env node
/**
 * Render "Harga Kopi Terkini" dari master data snapshot
 * (data/master_harga_terkini.json, diekspor bulanan dari master DB).
 *
 * Snapshot sudah difilter di sisi ekspor: hanya kemasan 1 kg,
 * minimum 20 listing per segmen setelah pangkas outlier ±20%,
 * jenis/bentuk "tidak disebut/belum jelas" dibuang, proses kosong
 * diberi label "Unspecified". Harga pasar lokal (IDR) dan harga
 * ekspor (USD) ditampilkan terpisah — tidak pernah dicampur
 * atau dikonversi.
 *
 * UI: dua bagian — "Harga Lokal" dan "Harga Ekspor" — masing-masing
 * berisi kartu per jenis dengan panel Green bean & Roasted bean.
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
const usd = v => `US$${new Intl.NumberFormat('en-US', { maximumFractionDigits: v % 1 ? 2 : 0 }).format(v)}`;
const money = (v, cur) => cur === 'USD' ? usd(v) : idr(v);

const JENIS_ORDER = ['Arabika', 'Robusta', 'Blend', 'Liberika', 'Ekselsa'];
const BENTUK_ORDER = ['Green bean', 'Roasted bean', 'Bubuk', 'Instan/kemasan'];
const BENTUK_LABEL = { 'Green bean': 'Green bean', 'Roasted bean': 'Roasted bean', 'Bubuk': 'Bubuk', 'Instan/kemasan': 'Instan' };
const PROSES_ORDER = ['Washed', 'Full wash', 'Semi-washed', 'Natural', 'Honey', 'Wine', 'Anaerobik', 'Giling basah', 'Monsooned', 'Espresso', 'Unspecified'];

const prosesSort = p => { const i = PROSES_ORDER.indexOf(p); return i === -1 ? 50 : i; };
const bentukSort = b => { const i = BENTUK_ORDER.indexOf(b); return i === -1 ? 50 : i; };
const jenisSort = j => { const i = JENIS_ORDER.indexOf(j); return i === -1 ? 99 : i; };

function renderMarket(pasar, titleId, titleEn, noteId, noteEn) {
  const items = rows.filter(r => (r.pasar || 'lokal') === pasar);
  if (!items.length) return '';
  const byJenis = new Map();
  for (const r of items) {
    if (!byJenis.has(r.jenis)) byJenis.set(r.jenis, []);
    byJenis.get(r.jenis).push(r);
  }
  const jenisList = [...byJenis.keys()].sort((a, b) => jenisSort(a) - jenisSort(b));
  const cur = items[0].mata_uang === 'USD' ? 'USD' : 'IDR';

  const cards = jenisList.map(jenis => {
    const list = byJenis.get(jenis);
    const byBentuk = new Map();
    for (const r of list) {
      if (!byBentuk.has(r.bentuk)) byBentuk.set(r.bentuk, []);
      byBentuk.get(r.bentuk).push(r);
    }
    const panels = [...byBentuk.keys()].sort((a, b) => bentukSort(a) - bentukSort(b)).map(bentuk => {
      const procs = byBentuk.get(bentuk).sort((a, b) => prosesSort(a.proses) - prosesSort(b.proses));
      const lis = procs.map(r => `<li class="master-price-row${r.proses === 'Unspecified' ? ' is-unspecified' : ''}">
        <span class="master-price-proses">${esc(r.proses)}</span>
        <span class="master-price-value"><strong>${money(r.harga_per_kg, cur)}</strong><small>/kg · n=${r.jumlah_produk}</small></span>
      </li>`).join('');
      return `<div class="master-price-panel">
        <h3 class="master-price-bentuk">${esc(BENTUK_LABEL[bentuk] || bentuk)}</h3>
        <ul class="master-price-list">${lis}</ul>
      </div>`;
    }).join('');
    const totalN = list.reduce((n, r) => n + r.jumlah_produk, 0);
    return `<section class="master-price-card" aria-label="${esc(titleId)} ${esc(jenis)} per kg, kemasan 1 kg">
      <header class="master-price-card-head"><h3>${esc(jenis)}</h3><span class="master-price-card-meta">${list.length} segmen · ${totalN.toLocaleString('id-ID')} listing · kemasan 1 kg</span></header>
      <div class="master-price-panels">${panels}</div>
    </section>`;
  }).join('');

  return `<section class="master-price-market" aria-label="${esc(titleEn)}">
    <h3 class="master-price-market-title"><span class="id-copy">${esc(titleId)}</span><span class="en-copy">${esc(titleEn)}</span></h3>
    <p class="master-price-market-note"><span class="id-copy">${esc(noteId)}</span><span class="en-copy">${esc(noteEn)}</span></p>
    <div class="master-price-grid">${cards}</div>
  </section>`;
}

const lokalHtml = renderMarket('lokal',
  'Harga Lokal · Rupiah', 'Local Prices · Rupiah',
  'Listing marketplace & penjual domestik dalam Rupiah. Tidak dicampur dengan harga ekspor.',
  'Domestic marketplace & seller listings in Rupiah. Not mixed with export prices.');
const eksporHtml = renderMarket('ekspor',
  'Harga Ekspor · USD', 'Export Prices · USD',
  'Harga khusus ekspor dalam dolar AS per kg — tidak dikonversi ke Rupiah.',
  'Export prices in US dollars per kg — not converted to Rupiah.');

const css = `<style>
.master-price-market{margin:16px 0 4px}
.master-price-market-title{font:700 20px/1.25 "Playfair Display",serif;margin:0 0 4px;color:var(--coffee)}
.master-price-market-title .en-copy{display:block;font-size:13px;font-family:"DM Sans",sans-serif;font-weight:600;color:var(--muted);letter-spacing:.04em;text-transform:uppercase}
.master-price-market-note{margin:0 0 12px;color:var(--muted);font-size:12px}
.master-price-grid{display:grid;gap:18px}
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

const totalProduk = rows.reduce((n, r) => n + r.jumlah_produk, 0);
const tableHtml = `${css}${lokalHtml}${eksporHtml}
<p class="price-method-note"><span class="id-copy">Median dihitung dari ${totalProduk.toLocaleString('id-ID')} listing produk kopi kemasan 1 kg pada ${rows.length.toLocaleString('id-ID')} segmen di master data harga. Harga <strong>lokal</strong> hanya dari listing Rupiah; harga <strong>ekspor</strong> hanya dari listing USD dan tidak pernah dicampur atau dikonversi. Hanya segmen dengan minimal 20 listing yang ditampilkan; harga di luar median ±20% dibuang sebagai outlier, dan proses yang tidak disebutkan diberi label “Unspecified”. Angka ini adalah median segmen, bukan harga satu produk, transaksi, atau harga tingkat petani.</span><span class="en-copy">Medians are computed from ${totalProduk.toLocaleString('id-ID')} coffee listings in 1 kg packs across ${rows.length.toLocaleString('id-ID')} segments in the master price database. <strong>Local</strong> prices come only from Rupiah listings; <strong>export</strong> prices come only from USD listings and are never pooled or converted. Only segments with at least 20 listings are shown; prices outside ±20% of the median are dropped as outliers, and unlisted processes are labeled “Unspecified”. Each figure is a segment median — not a single-product price, transaction, or farm-gate price.</span></p>`;

const screenHtml = `<details class="price-screening"><summary><span class="id-copy">Cakupan dan metode data harga</span><span class="en-copy">Price data coverage and method</span></summary><p><span class="id-copy">Kartu ini menampilkan median harga per kg untuk kemasan 1 kg, dipisah menjadi dua pasar: <strong>lokal</strong> (listing Rupiah dari marketplace & penjual domestik) dan <strong>ekspor</strong> (harga khusus ekspor dalam USD, tidak dikonversi). Dalam tiap pasar, harga dikelompokkan per jenis kopi (Arabika, Robusta, dst), bentuk biji (Green bean, Roasted bean), dan proses (Washed, Natural, Honey, Wine, dst). Hanya segmen dengan minimal 20 listing setelah pembuangan outlier (harga di luar median ±20%) yang ditampilkan; jenis atau bentuk yang tidak jelas tidak dihitung, dan proses yang tidak disebutkan diberi label “Unspecified”. Sumber mencakup listing publik, marketplace (Tokopedia/Shopee), catatan lapangan/OCR, dan data terkurasi; listing duplikat digabung.</span><span class="en-copy">These cards show median price per kg for 1 kg packs, split into two markets: <strong>local</strong> (Rupiah listings from domestic marketplaces & sellers) and <strong>export</strong> (export prices in USD, not converted). Within each market, prices are grouped by coffee type (Arabica, Robusta, etc.), bean form (green bean, roasted bean), and process (Washed, Natural, Honey, Wine, etc.). Only segments with at least 20 listings after outlier removal (prices outside ±20% of the median) are shown; unclear types or forms are excluded, and unlisted processes are labeled “Unspecified”. Sources include public listings, marketplaces (Tokopedia/Shopee), field/OCR records, and curated data; duplicates are merged.</span></p></details>`;

const rawUpdated = Date.parse(snapshot.generated_at || '');
const updatedAt = Number.isNaN(rawUpdated)
  ? ''
  : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(rawUpdated) + ' WIB';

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
  html = replaceRegion(html, 'PRICE_COUNT', `${totalProduk.toLocaleString('id-ID')} listing 1 kg · ${rows.length} segmen`);
  if (updatedAt) html = replaceRegion(html, 'PRICE_UPDATED', updatedAt);
  fs.writeFileSync(filePath, html);
}
console.log(`Kartu harga master: ${rows.length} segmen (${rows.filter(r => r.pasar === 'lokal').length} lokal, ${rows.filter(r => r.pasar === 'ekspor').length} ekspor), ${totalProduk} listing.`);

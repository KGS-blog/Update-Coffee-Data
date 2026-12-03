#!/usr/bin/env node
/**
 * Render tabel "Harga Kopi Terkini" dari master data snapshot
 * (data/master_harga_terkini.json, diekspor bulanan dari master DB).
 *
 * Menimpa region PRICE_CHART / PRICE_SCREENING yang diisi
 * render-static-coffee-price-chart.js bila snapshot tersedia.
 * Timestamp observasi tidak ditampilkan per baris — hanya tanggal
 * pembaruan snapshot level halaman.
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
const rows = Array.isArray(snapshot.segmen) ? snapshot.segmen : [];
if (!rows.length) {
  console.log('Snapshot master kosong — chart bulanan tetap dipakai.');
  process.exit(0);
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const idr = v => `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(v)}`;
const th = label => `<th scope="row">${esc(label)}</th>`;

const tableRows = rows.map(r => `<tr>${th(r.jenis)}<td>${esc(r.bentuk)}</td><td>${esc(r.proses)}</td><td>${esc(r.ukuran)}</td><td class="num">${idr(r.harga_per_kg)}</td><td class="num">${r.harga_per_kemasan ? idr(r.harga_per_kemasan) : '—'}</td><td class="num">${r.jumlah_produk}</td></tr>`).join('');

const tableHtml = `<div class="master-price-table-wrap"><div class="master-price-filter"><input type="search" id="master-price-filter" placeholder="Saring jenis, bentuk, proses, atau ukuran…" aria-label="Saring tabel harga"><span id="master-price-count"></span></div><div class="price-table-scroll"><table class="price-period-table master-price-table"><thead><tr><th>Jenis</th><th>Bentuk</th><th>Proses</th><th>Ukuran</th><th>Median harga/kg</th><th>Harga per kemasan</th><th>Produk</th></tr></thead><tbody>${tableRows}</tbody></table></div><p class="price-method-note"><span class="id-copy">Median dihitung dari ${rows.reduce((n, r) => n + r.jumlah_produk, 0).toLocaleString('id-ID')} listing produk kopi pada ${rows.length.toLocaleString('id-ID')} segmen di master data harga (listing publik, marketplace, dan catatan lapangan). Setiap sel adalah median segmen, bukan harga satu produk; angka ini bukan harga transaksi atau harga tingkat petani.</span><span class="en-copy">Medians are computed from ${rows.reduce((n, r) => n + r.jumlah_produk, 0).toLocaleString('id-ID')} coffee product listings across ${rows.length.toLocaleString('id-ID')} segments in the master price database (public listings, marketplaces, and field records). Each cell is a segment median, not a single-product price; these are not transaction or farm-gate prices.</span></p><script>(function(){var input=document.getElementById('master-price-filter'),tbody=document.querySelector('.master-price-table tbody'),out=document.getElementById('master-price-count'),all=[...tbody.rows];function apply(){var q=(input.value||'').toLocaleLowerCase('id');var n=0;all.forEach(function(tr){var hit=!q||tr.textContent.toLocaleLowerCase('id').indexOf(q)>=0;tr.style.display=hit?'':'none';if(hit)n++});out.textContent=n+' dari '+all.length+' segmen'}input.addEventListener('input',apply);apply()})();</script></div>`;

const screenHtml = `<details class="price-screening"><summary><span class="id-copy">Cakupan dan metode data harga</span><span class="en-copy">Price data coverage and method</span></summary><p><span class="id-copy">Tabel ini menampilkan harga terkini per segmen dari master data harga kopi: jenis (Arabika/Robusta/dll), bentuk (green bean, roasted bean, bubuk, instan), proses (Natural, Washed, Honey, Wine, dst), dan ukuran kemasan. Setiap sel adalah median dari listing pada segmen tersebut — bukan harga satu produk tertentu dan bukan transaksi. Sumber mencakup listing publik, marketplace (Tokopedia/Shopee), catatan lapangan/OCR, dan data terkurasi; listing duplikat digabung, varian ukuran tidak dicampur, dan data USD tidak dikonversi.</span><span class="en-copy">This table shows current prices per segment from the master coffee price database: type (Arabica/Robusta/etc.), form (green bean, roasted bean, ground, instant), process (Natural, Washed, Honey, Wine, etc.), and pack size. Each cell is the median of listings in that segment — not a single-product price and not a transaction. Sources include public listings, marketplaces (Tokopedia/Shopee), field/OCR records, and curated data; duplicates are merged, pack-size variants are kept separate, and USD data are not converted.</span></p></details>`;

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
  html = replaceRegion(html, 'PRICE_COUNT', `${totalProduk.toLocaleString('id-ID')} listing dalam ${rows.length.toLocaleString('id-ID')} segmen`);
  if (updatedAt) html = replaceRegion(html, 'PRICE_UPDATED', updatedAt);
  fs.writeFileSync(filePath, html);
}
console.log(`Tabel master: ${rows.length} segmen, ${totalProduk} listing.`);

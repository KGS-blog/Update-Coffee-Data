const fs = require('node:fs');
const path = require('node:path');
const { BERITA_KLASTER, clusterBerita } = require('../BERITA_KLASTER_FINAL.js');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://kabarkopi.com';
const sourcePath = path.join(ROOT, 'data/editorial-current.json');
const doc = fs.existsSync(sourcePath) ? JSON.parse(fs.readFileSync(sourcePath, 'utf8')) : { articles: [] };
const feedPath = path.join(ROOT, 'data/berita-all.json');
const feed = fs.existsSync(feedPath) ? JSON.parse(fs.readFileSync(feedPath, 'utf8')) : { artikel: [] };
const catalogPath = path.join(ROOT, 'data/cluster-catalog.json');
const decisionsPath = path.join(ROOT, 'data/cluster-decisions.json');
const catalog = fs.existsSync(catalogPath) ? JSON.parse(fs.readFileSync(catalogPath, 'utf8')) : { clusters: BERITA_KLASTER };
const decisions = fs.existsSync(decisionsPath) ? JSON.parse(fs.readFileSync(decisionsPath, 'utf8')) : { overrides: [] };
const definitions = Array.isArray(catalog.clusters) && catalog.clusters.length ? catalog.clusters : BERITA_KLASTER;
const asIsoDate = value => {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : '';
};
const homepageLastmod = asIsoDate(feed.fetched || doc.generated_at);

const articleOverrides = new Map((decisions.overrides || []).map(item => [String(item.url || item.tautan || ''), item]));
const directFeedArticles = (feed.artikel || []).filter(item => {
  const key = String(item.tautan || item.link || '');
  const override = articleOverrides.get(key);
  const irrelevant = item.cluster_assignment === 'editor_irrelevant'
    || override?.decision === 'irrelevant'
    || String(override?.cluster_id || '').toLowerCase() === 'tidak-relevan';
  const googleDiscoveryUrl = /^(https?:\/\/)?(news\.google\.com|google\.com)\//i.test(key);
  return !irrelevant && item.link_type !== 'aggregator_redirect' && !googleDiscoveryUrl;
});
const feedArticles = directFeedArticles.map(item => {
  const override = articleOverrides.get(String(item.tautan || item.link || ''));
  const cluster = override?.cluster_id || override?.klaster;
  return cluster ? { ...item, cluster_id: cluster, cluster_assignment: 'editor_override' } : item;
});
global.window = { BERITA_KLASTER: definitions };
const clustering = clusterBerita(feedArticles);
delete global.window;
const latestNews = directFeedArticles.slice().sort((a, b) => Date.parse(b.tanggal || '') - Date.parse(a.tanggal || '')).slice(0, 6);
const leadSummary = item => {
  const raw = item?.source_description || item?.deskripsi || item?.description || item?.content_excerpt || '';
  let text = String(raw).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&#39;|&apos;/gi, String.fromCharCode(39)).replace(/&quot;/gi, '"').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
  const title = String(item?.source_title || item?.judul || '').trim();
  if (title && text.toLocaleLowerCase('id-ID').startsWith(title.toLocaleLowerCase('id-ID'))) text = text.slice(title.length).replace(/^\s*[-–—:|.]+\s*/, '');
  if (!text) return '';
  const limit = 230;
  if (text.length > limit) {
    const excerpt = text.slice(0, limit + 1);
    const boundary = Math.max(excerpt.lastIndexOf('. '), excerpt.lastIndexOf('! '), excerpt.lastIndexOf('? '));
    text = boundary > 110 ? excerpt.slice(0, boundary + 1) : `${excerpt.slice(0, limit).replace(/\s+\S*$/, '')}…`;
  }
  return text;
};
const psdDoc = fs.existsSync(path.join(ROOT, 'data/psd.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/psd.json'), 'utf8')) : { data: [] };
const exportDoc = fs.existsSync(path.join(ROOT, 'data/ekspor.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ekspor.json'), 'utf8')) : { data: [] };
const icoDoc = fs.existsSync(path.join(ROOT, 'data/ico-trade-data.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ico-trade-data.json'), 'utf8')) : null;
const icoExportRank = icoDoc?.rankings?.metrics?.export_volume;
const industryPillarId = icoDoc?.status === 'success' && icoExportRank?.rank && icoExportRank?.countries_count
  ? `Pada ${icoDoc.year}, ICO menempatkan Indonesia di peringkat ${icoExportRank.rank} dari ${icoExportRank.countries_count} pelapor volume ekspor. Telusuri negara tujuan dan bentuk ekspor, lalu bandingkan seri ICO, USDA, dan BPS.`
  : psdRows.length
    ? `Data USDA terbaru mencatat produksi Indonesia ${fmtID(Number(psdRows.find(row => Number(row.tahun) === psdYear && row.atribut === 'Production')?.nilai) || 0)} ribu kantong 60 kg pada MY ${psdYear}. Telusuri ekspor, konsumsi, dan seri ICO serta BPS untuk melihat cakupan tiap sumber.`
    : 'Jelajahi data produksi, perdagangan, dan konsumsi kopi Indonesia dari ICO, USDA, dan BPS, dengan cakupan setiap sumber dijelaskan.';
const industryPillarEn = icoDoc?.status === 'success' && icoExportRank?.rank && icoExportRank?.countries_count
  ? `In ${icoDoc.year}, ICO ranked Indonesia ${icoExportRank.rank} of ${icoExportRank.countries_count} reporting exporters by volume. Explore destinations and export forms, then compare ICO, USDA, and BPS series.`
  : psdRows.length
    ? `The latest USDA data records Indonesia's production at ${new Intl.NumberFormat('en-US').format(Number(psdRows.find(row => Number(row.tahun) === psdYear && row.atribut === 'Production')?.nilai) || 0)} thousand 60-kg bags in MY ${psdYear}. Explore exports, consumption, and ICO and BPS series with each source's coverage.`
    : 'Explore Indonesia coffee production, trade, and consumption data from ICO, USDA, and BPS, with each source’s coverage explained.';
const reports = (doc.articles || []).filter(item => item.status === 'ai_generated' || item.status === 'editor_selected');
const editorialUpdateNotice = doc.status === 'retained_previous' ? ' Belum cukup berita penerbit langsung untuk membuat laporan baru; laporan terakhir tetap ditampilkan dan belum diperbarui.' : '';
const output = path.join(ROOT, 'analisis-kopi');
fs.mkdirSync(output, { recursive: true });

const esc = value => String(value || '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char]));
const slugify = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g,' dan ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70) || 'analisis-pasar-kopi';
const safeUrl = value => { try { const url = new URL(value); return ['https:','http:'].includes(url.protocol) ? url.href : ''; } catch (_) { return ''; } };
const sourceRouteLabel = value => { try { return new URL(value).hostname === 'news.google.com' ? ' · tautan Google News' : ''; } catch (_) { return ''; } };
const fmtID = value => new Intl.NumberFormat('id-ID').format(value);
const lastDataDate = [psdDoc.fetched, exportDoc.fetched].filter(Boolean).sort().at(-1);
const dataUpdated = psdDoc.status === 'stale'
  ? `Data USDA: pembaruan terakhir berhasil ${psdDoc.fetched ? new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(psdDoc.fetched)) : 'tanggal tidak tersedia'}`
  : lastDataDate ? `Data terakhir diperbarui ${new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(lastDataDate))}` : 'Tanggal pembaruan data tidak tersedia';
const psdRows = psdDoc.data || [];
const psdYear = Math.max(0, ...psdRows.map(row => Number(row.tahun) || 0));
const psdLabels = { Production: 'Produksi', Exports: 'Ekspor', 'Domestic Consumption': 'Konsumsi domestik', 'Ending Stocks': 'Stok akhir' };
const psdSummary = Object.entries(psdLabels).map(([key, label]) => {
  const row = psdRows.find(item => Number(item.tahun) === psdYear && item.atribut === key);
  return row ? `<div class="stat"><strong>${fmtID(Number(row.nilai))}</strong><span>${label} · MY ${psdYear}</span></div>` : '';
}).join('') || '<div class="empty">Data USDA belum tersedia.</div>';
const psdMarketLabels = { Production:'Produksi total', 'Arabica Production':'Produksi Arabika', 'Robusta Production':'Produksi Robusta', Exports:'Ekspor total', 'Domestic Consumption':'Konsumsi domestik', 'Ending Stocks':'Stok akhir' };
const psdMarketRows = Object.entries(psdMarketLabels).map(([key,label]) => { const row=psdRows.find(item=>Number(item.tahun)===psdYear&&item.atribut===key); return row?`<tr><th>${label}</th><td>MY ${psdYear}</td><td>${fmtID(Number(row.nilai))}</td></tr>`:'' }).filter(Boolean).join('');
const psdMarketTable = psdMarketRows ? `<table class="market-table"><thead><tr><th>Indikator</th><th>Tahun pemasaran</th><th>Ribu kantong 60 kg</th></tr></thead><tbody>${psdMarketRows}</tbody></table>` : '<p class="empty">Data USDA PSD belum tersedia.</p>';
const exportRows = (exportDoc.data || []).filter(row => !row.trade_flow || row.trade_flow === 'export');
const exportYear = Math.max(0, ...exportRows.map(row => Number(row.year) || 0));
const latestExports = exportRows.filter(row => Number(row.year) === exportYear);
const exportVolume = latestExports.reduce((sum, row) => sum + (Number(row.volume) || 0), 0);
const exportValue = latestExports.reduce((sum, row) => sum + (Number(row.value_usd) || 0), 0);
const exportSummary = exportVolume || exportValue
  ? `<div class="stat"><strong>${fmtID(exportVolume)} ton</strong><span>Volume ekspor ${exportYear}</span></div><div class="stat"><strong>US$ ${(exportValue / 1e9).toLocaleString('id-ID',{maximumFractionDigits:2})} miliar</strong><span>Nilai ekspor ${exportYear}</span></div>`
  : '<div class="empty">Data perdagangan BPS belum tersedia.</div>';
const marketDoc = fs.existsSync(path.join(ROOT, 'data/market-data.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/market-data.json'), 'utf8')) : {};
const marketArabica = Number(marketDoc.arabica?.current) || 0;
const marketRobusta = Number(marketDoc.robusta?.current) || 0;
const marketFx = Number(marketDoc.idrUsd?.current) || 0;
const calcArabicaUsdKg = marketArabica / 100 * 2.2046226218;
const marketSnapshotHtml = (value, unit, sourceDate = '') => `<strong>${fmtID(value)} ${unit}</strong>${sourceDate ? ` <span class="source-line">· ${esc(sourceDate)}</span>` : ''}`;
const marketRowsByYear = [...new Set(exportRows.filter(row => row.trade_flow === 'export').map(row => Number(row.year)))].filter(Number.isFinite).sort((a,b)=>b-a).slice(0,2).map(year => {
  const rows = exportRows.filter(row => Number(row.year) === year && row.trade_flow === 'export' && /^09\d{4,}$/.test(String(row.hs_code || '')));
  const totalVolume = rows.reduce((sum,row)=>sum+(Number(row.volume)||0),0);
  const totalValue = rows.reduce((sum,row)=>sum+(Number(row.value_usd)||0),0);
  const arabica = rows.filter(row=>/arabika/i.test(row.hs_description_id||'')).reduce((sum,row)=>sum+(Number(row.volume)||0),0);
  const robusta = rows.filter(row=>/robusta/i.test(row.hs_description_id||'')).reduce((sum,row)=>sum+(Number(row.volume)||0),0);
  return { year, totalVolume, totalValue, html: `<tr><th>${year}</th><td>${fmtID(totalVolume)} ton</td><td>US$ ${(totalValue/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})} miliar</td><td>${fmtID(arabica)}</td><td>${fmtID(robusta)}</td></tr>` };
});
const staticExportTable = marketRowsByYear.length ? `<table class="market-table"><thead><tr><th>Tahun rujukan</th><th>Volume tercatat</th><th>Nilai tercatat</th><th>Arabika (ton)</th><th>Robusta (ton)</th></tr></thead><tbody>${marketRowsByYear.map(row=>row.html).join('')}</tbody></table>` : '<p class="empty">Data ekspor BPS belum tersedia.</p>';
const staticExportTrend = marketRowsByYear.length > 1 ? `Pada baris yang tercakup dalam feed saat ini, volume ekspor tercatat ${((marketRowsByYear[0].totalVolume/marketRowsByYear[1].totalVolume-1)*100)>=0?'naik':'turun'} ${Math.abs((marketRowsByYear[0].totalVolume/marketRowsByYear[1].totalVolume-1)*100).toLocaleString('id-ID',{maximumFractionDigits:1})}% dan nilainya ${((marketRowsByYear[0].totalValue/marketRowsByYear[1].totalValue-1)*100)>=0?'naik':'turun'} ${Math.abs((marketRowsByYear[0].totalValue/marketRowsByYear[1].totalValue-1)*100).toLocaleString('id-ID',{maximumFractionDigits:1})}% dari ${marketRowsByYear[1].year} ke ${marketRowsByYear[0].year}. Ini menjelaskan data yang tersedia, bukan penyebab perubahannya.` : 'Perbandingan tren memerlukan sedikitnya dua tahun data yang tersedia.';
const icoNumber = value => new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}).format(Number(value)||0);
const icoRows = (icoDoc?.top_destinations || []).slice(0,5).map(item => `<tr><th><span class="id-copy">${esc(item.name_id || item.name)}</span><span class="en-copy">${esc(item.name)}</span></th><td>${icoNumber(item.bags_60kg)} <span class="id-copy">kantong 60 kg</span><span class="en-copy">60-kg bags</span></td><td>${icoNumber(item.tonnes)} <span class="id-copy">ton</span><span class="en-copy">tonnes</span></td></tr>`).join('');
const icoRankLabels = { export_volume:['Peringkat volume ekspor','Coffee export volume rank'], import_volume:['Peringkat volume impor','Coffee import volume rank'], reexport_volume:['Peringkat volume re-ekspor','Coffee re-export volume rank'], production:['Peringkat produksi','Coffee production rank'], consumption:['Peringkat konsumsi','Coffee consumption rank'] };
const icoRankRows = Object.entries(icoRankLabels).map(([key, labels]) => { const item=icoDoc?.rankings?.metrics?.[key]; return item?.rank ? `<tr><th><span class="id-copy">${labels[0]}</span><span class="en-copy">${labels[1]}</span></th><td>#${item.rank} dari ${item.countries_count}</td></tr>` : ''; }).join('');
const icoRankChart = `<section class="ico-bar-chart"><h3><span class="id-copy">Posisi Indonesia dalam peringkat negara pelapor</span><span class="en-copy">Indonesia’s position in reported country rankings</span></h3>${Object.entries(icoRankLabels).map(([key,labels])=>{const item=icoDoc?.rankings?.metrics?.[key],standing=item?.rank&&item?.countries_count?(item.countries_count-item.rank+1)/item.countries_count*100:0;return item?.rank&&item?.countries_count?`<div class="ico-bar-row"><span><span class="id-copy">${labels[0]}</span><span class="en-copy">${labels[1]}</span></span><span class="ico-bar-track"><i style="width:${standing}%"></i></span><strong>#${item.rank} / ${item.countries_count}</strong></div>`:''}).join('')}<p class="source-line"><span class="id-copy">Batang lebih panjang berarti posisi lebih dekat ke peringkat pertama. Jumlah negara pembanding berbeda pada tiap indikator.</span><span class="en-copy">Longer bars mean a position closer to first place. Each position uses its own reporting-country count.</span></p></section>`;
const icoExportCountryNames={BR:['Brazil','Brasil'],VN:['Viet Nam','Vietnam'],CO:['Colombia','Kolombia'],ID:['Indonesia','Indonesia'],UG:['Uganda','Uganda']};
const icoExportVolumeMetric=icoDoc?.rankings?.metrics?.export_volume;
const icoExportCountryRows=(icoExportVolumeMetric?.top_five||[]).map(row=>({iso:row.iso,value:Number(row.value)}));
const icoExportVolumeMax=Math.max(...icoExportCountryRows.map(row=>row.value),1);
const icoExportCountryChart=icoExportCountryRows.length?`<section class="ico-bar-chart"><h3><span class="id-copy">Perbandingan volume ekspor kopi · lima negara teratas</span><span class="en-copy">Coffee export volume by country · top five</span></h3><p class="source-line"><span class="id-copy">Volume tercatat tahun ${esc(icoDoc.year)}, dalam kantong 60 kg. Indonesia ditandai khusus.</span><span class="en-copy">Reported volume for ${esc(icoDoc.year)}, in 60-kg bags. Indonesia is highlighted.</span></p>${icoExportCountryRows.map(row=>`<div class="ico-bar-row ${row.iso==='ID'?'ico-country-highlight':''}"><span><span class="id-copy">${icoExportCountryNames[row.iso]?.[1]||row.iso}</span><span class="en-copy">${icoExportCountryNames[row.iso]?.[0]||row.iso}</span></span><span class="ico-bar-track"><i style="width:${row.value/icoExportVolumeMax*100}%"></i></span><strong>${icoNumber(row.value)}</strong></div>`).join('')}</section>`:'';
const icoTradeRows = [['Ekspor','Exports','exports_bags_60kg','exports_value_usd'],['Impor','Imports','imports_bags_60kg','imports_value_usd'],['Re-ekspor','Re-exports','reexports_bags_60kg','reexports_value_usd']].map(([id,en,volume,value]) => `<tr><th><span class="id-copy">${id}</span><span class="en-copy">${en}</span></th><td>${icoNumber(icoDoc?.trade?.[volume])}</td><td>US$ ${icoNumber(icoDoc?.trade?.[value])}</td></tr>`).join('');
const icoMixLabels = { G:['Biji hijau','Green coffee'], R:['Biji sangrai','Roasted coffee'], S:['Larut/instan','Soluble coffee'] };
const icoMixRows = Object.entries(icoMixLabels).map(([key,labels]) => { const share=Number(icoDoc?.export_composition?.grs?.[key]); return Number.isFinite(share) ? `<tr><th><span class="id-copy">${labels[0]}</span><span class="en-copy">${labels[1]}</span></th><td>${(share*100).toLocaleString('id-ID',{maximumFractionDigits:1})}%</td></tr>` : ''; }).join('');
const icoHistory = (icoDoc?.production?.series || []).map(row => ({ year:Number(row[0]), production:Number(row[1]), consumption:Number((icoDoc?.consumption?.series || []).find(item => item[0] === row[0])?.[1]) })).filter(row => row.production > 0 && row.consumption > 0).slice(-12);
const icoHistoryChart = icoHistory.length > 1 ? (() => { const W=760,H=260,L=62,R=18,T=20,B=44,max=Math.max(...icoHistory.flatMap(row=>[row.production,row.consumption]))*1.12,x=i=>L+i*(W-L-R)/(icoHistory.length-1),y=value=>T+(H-T-B)*(1-value/max),points=key=>icoHistory.map((row,i)=>`${x(i).toFixed(1)},${y(row[key]).toFixed(1)}`).join(' '),ticks=[0,.5,1].map(f=>`<g><line x1="${L}" x2="${W-R}" y1="${y(max*f)}" y2="${y(max*f)}" stroke="#e7e1d8"/><text x="${L-8}" y="${y(max*f)+4}" text-anchor="end" fill="#746f68" font-size="11">${icoNumber(max*f)}</text></g>`).join(''),years=icoHistory.map((row,i)=>i%2===0||i===icoHistory.length-1?`<text x="${x(i)}" y="${H-14}" text-anchor="middle" fill="#746f68" font-size="11">${row.year}</text>`:'').join('');return `<figure class="ico-chart"><figcaption><span class="id-copy">Produksi dan konsumsi domestik kopi Indonesia · tahun kopi ICO</span><span class="en-copy">Indonesia coffee production and domestic consumption · ICO coffee year</span></figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="ICO production and consumption, 60-kg bags">${ticks}<polyline points="${points('production')}" fill="none" stroke="#a9472d" stroke-width="3"/><polyline points="${points('consumption')}" fill="none" stroke="#526c56" stroke-width="3"/>${icoHistory.map((row,i)=>`<circle cx="${x(i)}" cy="${y(row.production)}" r="3.5" fill="#a9472d"/><circle cx="${x(i)}" cy="${y(row.consumption)}" r="3.5" fill="#526c56"/>`).join('')}${years}</svg><div class="ico-legend"><span><i style="background:#a9472d"></i><span class="id-copy">Produksi</span><span class="en-copy">Production</span></span><span><i style="background:#526c56"></i><span class="id-copy">Konsumsi domestik</span><span class="en-copy">Domestic consumption</span></span></div><p class="source-line"><span class="id-copy">Satuan: kantong 60 kg · Seri tahun kopi ICO.</span><span class="en-copy">Unit: 60-kg bags · ICO coffee-year series.</span></p></figure>`;})() : '';
const icoBarChart = (titleId, titleEn, entries, formatter) => { const max=Math.max(...entries.map(entry=>entry.value),1); return `<section class="ico-bar-chart"><h3><span class="id-copy">${titleId}</span><span class="en-copy">${titleEn}</span></h3>${entries.map(entry=>`<div class="ico-bar-row"><span>${entry.label}</span><span class="ico-bar-track"><i style="width:${Math.max(entry.value?1:0,entry.value/max*100)}%"></i></span><strong>${formatter(entry.value)}</strong></div>`).join('')}</section>`; };
const icoTradeVolumeChart = icoBarChart('Volume perdagangan · kantong 60 kg','Trade volume · 60-kg bags',[['Ekspor','Exports','exports_bags_60kg'],['Impor','Imports','imports_bags_60kg'],['Re-ekspor','Re-exports','reexports_bags_60kg']].map(([id,en,key])=>({label:`<span class="id-copy">${id}</span><span class="en-copy">${en}</span>`,value:Number(icoDoc?.trade?.[key])||0})),icoNumber);
const icoTradeValueChart = icoBarChart('Nilai pabean · dolar AS','Customs value · US dollars',[['Ekspor','Exports','exports_value_usd'],['Impor','Imports','imports_value_usd'],['Re-ekspor','Re-exports','reexports_value_usd']].map(([id,en,key])=>({label:`<span class="id-copy">${id}</span><span class="en-copy">${en}</span>`,value:Number(icoDoc?.trade?.[key])||0})),value=>`US$ ${icoNumber(value)}`);
const icoDestinationChart = icoBarChart('Tujuan ekspor utama · volume','Leading export destinations · volume',(icoDoc?.top_destinations||[]).slice(0,5).map(row=>({label:`<span class="id-copy">${esc(row.name_id||row.name)}</span><span class="en-copy">${esc(row.name)}</span>`,value:Number(row.bags_60kg)||0})),value=>`${icoNumber(value)} <span class="id-copy">kantong</span><span class="en-copy">bags</span>`);
const icoCompositionChart = icoBarChart('Komposisi ekspor · porsi volume','Export composition · share of volume',[['Biji hijau','Green coffee','G'],['Biji sangrai','Roasted coffee','R'],['Kopi larut/instan','Soluble coffee','S']].map(([id,en,key])=>({label:`<span class="id-copy">${id}</span><span class="en-copy">${en}</span>`,value:(Number(icoDoc?.export_composition?.grs?.[key])||0)*100})),value=>`${value.toLocaleString('id-ID',{maximumFractionDigits:1})}%`);
const staticIcoExport = icoDoc?.status === 'success' ? `<p><span class="id-copy"><strong>${esc(icoDoc.year)}:</strong> ${icoNumber(icoDoc.exports.bags_60kg)} kantong 60 kg (${icoNumber(icoDoc.exports.tonnes)} ton) · nilai pabean US$ ${icoNumber(icoDoc.exports.value_usd)}.</span><span class="en-copy"><strong>${esc(icoDoc.year)}:</strong> ${icoNumber(icoDoc.exports.bags_60kg)} 60-kg bags (${icoNumber(icoDoc.exports.tonnes)} tonnes) · customs value US$ ${icoNumber(icoDoc.exports.value_usd)}.</span></p><div class="ico-chart-grid">${icoTradeVolumeChart}${icoTradeValueChart}</div>${icoDestinationChart}${icoCompositionChart}${icoRankChart}${icoExportCountryChart}${icoHistoryChart}<details class="ico-tables"><summary><span class="id-copy">Lihat peringkat dan tabel rinci</span><span class="en-copy">View rankings and detailed tables</span></summary><h3><span class="id-copy">Ranking Indonesia dalam data ICO</span><span class="en-copy">Indonesia's ICO country rankings</span></h3><table class="market-table"><thead><tr><th><span class="id-copy">Indikator</span><span class="en-copy">Measure</span></th><th><span class="id-copy">Posisi · negara tersedia</span><span class="en-copy">Position · countries reported</span></th></tr></thead><tbody>${icoRankRows}</tbody></table><h3><span class="id-copy">Volume dan nilai perdagangan</span><span class="en-copy">Trade volume and value</span></h3><table class="market-table"><thead><tr><th><span class="id-copy">Arus</span><span class="en-copy">Flow</span></th><th><span class="id-copy">Kantong 60 kg</span><span class="en-copy">60-kg bags</span></th><th><span class="id-copy">Nilai pabean</span><span class="en-copy">Customs value</span></th></tr></thead><tbody>${icoTradeRows}</tbody></table><h3><span class="id-copy">Tujuan ekspor terbesar menurut volume</span><span class="en-copy">Top export destinations by volume</span></h3><table class="market-table"><thead><tr><th><span class="id-copy">Negara tujuan</span><span class="en-copy">Destination</span></th><th>Volume</th><th><span class="id-copy">Setara metrik</span><span class="en-copy">Metric equivalent</span></th></tr></thead><tbody>${icoRows}</tbody></table><h3><span class="id-copy">Bentuk ekspor menurut kelompok ICO</span><span class="en-copy">Export form by ICO group</span></h3><table class="market-table"><thead><tr><th><span class="id-copy">Bentuk</span><span class="en-copy">Form</span></th><th><span class="id-copy">Porsi volume</span><span class="en-copy">Share of volume</span></th></tr></thead><tbody>${icoMixRows}</tbody></table></details><p class="source-line"><span class="id-copy">Tahun kalender ${esc(icoDoc.year)}. Volume memakai kantong 60 kg; ton merupakan konversi satuan. Nilai adalah nilai pabean USD, bukan harga kopi. Seri produksi dan konsumsi tahunan serta rincian negara mitra dan proses tersedia pada data terstruktur. Cakupan ICO berbeda dari BPS; angka kedua sumber ditampilkan terpisah.</span><span class="en-copy">Calendar year ${esc(icoDoc.year)}. Volume is in 60-kg bags; tonnes are a unit conversion. Value is customs value in USD, not a coffee price. Annual production and consumption series, country partners and processing detail are available in the structured data. ICO coverage differs from BPS; figures from both sources are kept separate.</span></p>` : '<p class="empty">Data perdagangan ICO belum tersedia.</p>';
const exportSourceUrl = safeUrl(exportRows.find(row=>Number(row.year)===exportYear&&row.publication_url)?.publication_url)||'https://www.bps.go.id/';
const fileFor = (item, language) => `${slugify(item.cluster_id || item.cluster_name || item.article?.title || item.article_en?.title)}-${language}.html`;
const newsDate = item => item.tanggal ? new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(new Date(item.tanggal)) : '';
const categories = (clustering.klaster || []).slice();
if ((clustering.lainnya_items || []).length) categories.push({ nama: 'Lainnya', items: clustering.lainnya_items });
if ((clustering.unclassified_items || []).length) categories.push({ nama: 'Belum diklasifikasikan', items: clustering.unclassified_items });
categories.sort((a,b)=>(b.items||[]).length-(a.items||[]).length);
const classifiedCategories = categories.filter(c => !['lainnya','belum diklasifikasikan'].includes(String(c.nama).toLocaleLowerCase('id')));
const otherCategory = categories.find(c => String(c.nama).toLocaleLowerCase('id') === 'lainnya');
const unclassifiedCategory = categories.find(c => String(c.nama).toLocaleLowerCase('id') === 'belum diklasifikasikan');
const otherCount = (otherCategory?.items || []).length;
const unclassifiedCount = (unclassifiedCategory?.items || []).length;
const topicChips = classifiedCategories.slice(0,10).map(c=>`<button class="topic-chip" data-topic="${esc(c.nama)}">${esc(c.nama)} · ${fmtID((c.items||[]).length)}</button>`).join('') + (otherCount ? `<button class="topic-chip" data-topic="Lainnya">Lainnya · ${fmtID(otherCount)}</button>` : '') + (unclassifiedCount ? `<span class="topic-chip" aria-label="Berita belum diklasifikasikan">Belum diklasifikasikan · ${fmtID(unclassifiedCount)}</span>` : '');
const topicRows = classifiedCategories.slice(0,10).map(c=>`<div class="topic-row"><button data-topic="${esc(c.nama)}">${esc(c.nama)}</button><span>${fmtID((c.items||[]).length)} berita</span></div>`).join('') + (otherCount ? `<div class="topic-row"><button data-topic="Lainnya">Lainnya</button><span>${fmtID(otherCount)} berita</span></div>` : '') + (unclassifiedCount ? `<div class="topic-row"><span>Belum diklasifikasikan</span><span>${fmtID(unclassifiedCount)} berita</span></div>` : '') || '<p class="empty">Peta topik belum tersedia.</p>';
const totalNews = Number(clustering.total_artikel) || (feed.artikel||[]).length;
const topicNames = new Map(categories.flatMap(c=>(c.items||[]).map(item=>[String(item.tautan||''),c.nama])));
const newsCards = directFeedArticles.slice().sort((a,b)=>Date.parse(b.tanggal||'')-Date.parse(a.tanggal||'')).slice(0,24).map(item=>{
  const url=safeUrl(item.tautan), title=esc(item.judul||'Berita kopi'), cluster=esc(topicNames.get(String(item.tautan||''))||'Belum diklasifikasikan');
  return `<article class="news-card"><span class="category">${cluster}</span><h2 class="news-title">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${title}</a>`:title}</h2><div class="meta">${esc(item.sumber||'Sumber berita')}${newsDate(item)?` <i class="dot"></i> ${newsDate(item)}`:''}${sourceRouteLabel(url)}</div>${item.ringkasan?`<p class="news-desc">${esc(item.ringkasan)}</p>`:''}</article>`;
}).join('');
const analysisCards = classifiedCategories.map((c,index)=>{const count=(c.items||[]).length, share=totalNews?count/totalNews*100:0, avg=classifiedCategories.length?totalNews/classifiedCategories.length:0;return `<article class="analysis-card"><div class="eyebrow">${fmtID(count)} berita</div><div class="num">${Math.round(share)}%</div><h3>${esc(c.nama)}</h3><p>${avg?(count/avg).toLocaleString('id-ID',{maximumFractionDigits:1}):'0'}× rata-rata volume klaster · peringkat ${index+1} dari ${classifiedCategories.length}</p><div class="bar" aria-label="Porsi dari seluruh berita"><i style="width:${Math.max(1,share)}%"></i></div></article>`}).join('');
function citationIdsFor(article = {}) {
  const text = [article.summary, article.lead, ...(article.sections || []).flatMap(section => [section.heading, ...(section.paragraphs || [])]), article.conclusion, ...(article.recommendations || []).flatMap(rec => [rec.audience, rec.action, rec.basis])].join(' ');
  return new Set([...text.matchAll(/\[(\d+)\]/g)].map(match => match[1]));
}
function usesOrderedSourceUrls(article = {}) {
  if (article.citation_mode === 'input_source_ids') return false;
  const urls = Array.isArray(article.source_urls) ? article.source_urls : [];
  return urls.length > 0 && [...citationIdsFor(article)].every(id => Number(id) >= 1 && Number(id) <= urls.length);
}
function reportSources(item, article = item.article || {}, orderedUrls = usesOrderedSourceUrls(article)) {
  const inputs = item.input_sources || [];
  const sourceUrls = Array.isArray(article.source_urls) ? article.source_urls : [];
  if (article.citation_mode === 'input_source_ids') {
    const byId = new Map(inputs.map(source => [String(source.id), source]));
    return [...citationIdsFor(article)].map(id => byId.get(String(id))).filter(Boolean);
  }
  // Citations normally refer to positions in source_urls. If a generated draft
  // instead cites stable input IDs (such as [8]) beyond that shorter array,
  // retain the original numbered input list so citations still resolve.
  if (!orderedUrls && inputs.length) return inputs;
  const byUrl = new Map(inputs.map(source => [source.url, source]));
  // Keep source_urls positional: citation markers [1], [2], ... refer to this
  // exact order. A source may be absent from input_sources after enrichment;
  // dropping it here silently renumbers every later citation and can either
  // misattribute evidence or fail the whole publication workflow.
  const ordered = sourceUrls.map(url => {
    const known = byUrl.get(url);
    if (known) return known;
    let hostname = '';
    try { hostname = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
    return { id: '', url, source: hostname || 'Sumber penerbit', title: '' };
  });
  return ordered.length ? ordered : inputs;
}
const publicReports = reports.map(item=>{const article=item.article||{}, page=`analisis-kopi/${fileFor(item,'id')}`, cluster=BERITA_KLASTER.find(entry=>entry.slug===item.cluster_id||entry.nama===item.cluster_name), orderedUrls=usesOrderedSourceUrls(article), refs=reportSources(item,article,orderedUrls);const sources=refs.map((s,index)=>{const u=safeUrl(s.url);return u?`<li><a href="${esc(u)}" rel="noopener noreferrer">[${esc(orderedUrls?index+1:s.id)}] ${esc(s.source||'Sumber asli')}${s.title?` — ${esc(s.title)}`:''}</a></li>`:''}).filter(Boolean).join('');return `<article class="report-card"><span class="candidate-badge">Artikel analisis · Publik · ${esc(item.cluster_name||cluster?.nama||'Kopi')} · ${esc(item.period_days||'')} hari</span><h3><a href="${esc(page)}">${esc(article.title||'Analisis pasar kopi')}</a></h3>${article.summary?`<p><strong>${esc(article.summary)}</strong></p>`:''}${article.lead?`<p>${esc(article.lead)}</p>`:''}<p class="source-line">Analisis editorial otomatis dari berita yang dihimpun. Kategori dan jumlah berita menunjukkan pola pemberitaan, bukan verifikasi kebenaran klaim atau dampak ekonomi.</p>${sources?`<details><summary>Sumber yang dikutip (${refs.length})</summary><ol>${sources}</ol></details>`:''}<p><a href="${esc(page)}">Baca analisis lengkap, kesimpulan, rekomendasi, sumber, dan batas bukti →</a></p></article>`}).join('');
function homeEditorialPreview(item, language) {
  const en = language === 'en';
  const article = item && (en ? item.article_en : item.article);
  if (!article) return `<p class="source-line">${en ? 'A public editorial analysis will appear here when available.' : 'Analisis editorial publik akan tampil di sini saat tersedia.'}</p>`;
  const page = `/analisis-kopi/${fileFor(item, language)}`;
  const summary = String(article.summary || article.lead || '').trim();
  const excerpt = summary.length > 260 ? `${summary.slice(0, 257).trimEnd()}…` : summary;
  return `<article class="editorial-home-item"><h3><a href="${esc(page)}">${esc(article.title || (en ? 'Coffee Analysis' : 'Analisis Kopi'))}</a></h3>${excerpt ? `<p>${esc(excerpt)}</p>` : ''}<a class="editorial-home-link" href="${esc(page)}">${en ? 'Read the analysis →' : 'Baca analisis →'}</a></article>`;
}
const latestPublicReport = reports.find(item => item.article?.title);
const latestEnglishPublicReport = reports.find(item => item.article_en?.title);
function renderPage(item, language) {
  const en = language === 'en';
  const article = (en ? item.article_en : item.article) || {};
  const title = article.title || (en ? 'Coffee Market Analysis' : 'Analisis Pasar Kopi');
  const summary = article.summary || '';
  const lead = article.lead || '';
  const canonical = `${SITE}/analisis-kopi/${fileFor(item, language)}`;
  const altId = `${SITE}/analisis-kopi/${fileFor(item, 'id')}`;
  const altEn = item.article_en ? `${SITE}/analisis-kopi/${fileFor(item, 'en')}` : '';
  const date = item.generated_at || doc.generated_at || '';
  const cluster = BERITA_KLASTER.find(entry => entry.slug === item.cluster_id || entry.nama === item.cluster_name);
  const clusterName = en ? (item.cluster_name_en || cluster?.nama_en || item.cluster_name || '') : (item.cluster_name || '');
  const sections = (article.sections || []).map(section => `<section><h2>${esc(section.heading)}</h2>${(section.paragraphs || []).map(text => `<p>${esc(text)}</p>`).join('')}</section>`).join('');
  const recommendations = (article.recommendations || []).map(rec => `<li><strong>${esc(rec.audience)}:</strong> ${esc(rec.action)}<p class="basis">${en ? 'Basis' : 'Dasar'}: ${esc(rec.basis)}</p></li>`).join('');
  const hasOrderedUrls = usesOrderedSourceUrls(article);
  const sources = reportSources(item, article, hasOrderedUrls);
  const citationIds = citationIdsFor(article);
  const listedCitationIds = new Set(sources.map((source, index) => String(hasOrderedUrls ? index + 1 : source.id)));
  const missingCitations = [...citationIds].filter(id => !listedCitationIds.has(id));
  if (missingCitations.length) {
    throw new Error(`Citation/source mismatch in ${item.cluster_id || item.cluster_name} (${en ? 'en' : 'id'}): referenced source number(s) ${missingCitations.join(', ')} are not listed.`);
  }
  const sourceLinks = sources.map((source, index) => {
    const url = safeUrl(source.url);
    if (!url) return '';
    const aggregatorNote = url.hostname === 'news.google.com' ? (en ? ' · Google News aggregator' : ' · agregator Google News') : '';
    const label = `[${hasOrderedUrls ? index + 1 : source.id}] ${source.source || (en ? 'Original source' : 'Sumber asli')}${aggregatorNote}`;
    return `<li><a href="${esc(url)}" rel="noopener noreferrer">${esc(label)}</a>${source.title ? ` — ${esc(source.title)}` : ''}</li>`;
  }).filter(Boolean).join('');
  const editorialStatement = en
    ? 'Kabar Kopi editorial selection: a synthesis of selected publicly available articles, with links to publishers’ original reports.'
    : 'Pilihan editorial Kabar Kopi: sintesis artikel publik terpilih. Buka tautan sumber untuk konteks dan laporan lengkap dari penerbit.';
  const pageDescription = `${editorialStatement} ${summary || lead}`;
  const contentText = [editorialStatement, summary, lead, ...(article.sections || []).flatMap(s => [s.heading, ...(s.paragraphs || [])]), article.conclusion, ...(article.recommendations || []).flatMap(r => [r.audience, r.action, r.basis])].join(' ');
  const schema = { '@context':'https://schema.org','@type':'Article',headline:title,description:pageDescription.slice(0,300),articleSection:en?'Public editorial analysis':'Analisis editorial publik',genre:en?'Editorial synthesis of selected public coffee news':'Sintesis editorial dari pemberitaan publik terpilih tentang kopi',datePublished:date,dateModified:date,inLanguage:en?'en':'id',author:{'@type':'Organization',name:'Kabar Kopi Editorial'},publisher:{'@type':'Organization',name:'Kabar Kopi',url:`${SITE}/`},mainEntityOfPage:{'@type':'WebPage','@id':canonical},articleBody:contentText.slice(0,5000),isAccessibleForFree:true };
  const homeLabel = en ? '← Back to Kabar Kopi' : '← Kembali ke Kabar Kopi';
  const sourceLabel = en ? 'Sources' : 'Sumber berita';
  const conclusionLabel = en ? 'Conclusion' : 'Kesimpulan';
  const recommendationLabel = en ? 'Recommendations' : 'Rekomendasi';
  const evidenceLabel = en ? 'Evidence note' : 'Batas bukti';
  const languageLabel = en ? 'Bahasa Indonesia' : 'English';
  return `<!doctype html><html lang="${en?'en':'id'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Kabar Kopi</title><meta name="description" content="${esc(pageDescription.slice(0,300))}"><link rel="canonical" href="${canonical}"><link rel="alternate" hreflang="id" href="${altId}">${altEn?`<link rel="alternate" hreflang="en" href="${altEn}">`:''}<link rel="alternate" hreflang="x-default" href="${altId}"><meta property="og:type" content="article"><meta property="og:site_name" content="Kabar Kopi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(pageDescription.slice(0,300))}"><meta property="og:url" content="${canonical}"><meta name="twitter:card" content="summary"><script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script><style>:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#fbfaf7;color:#25231f;font:17px/1.75 system-ui,-apple-system,"Segoe UI",sans-serif}.wrap{max-width:850px;margin:auto;padding:28px 22px 64px}nav{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:36px;font-size:14px}a{color:#68472f}article{background:#fff;border:1px solid #e7e1d8;padding:clamp(22px,5vw,56px)}.eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:#a4472d;font-weight:700}h1,h2{font-family:Georgia,serif;line-height:1.25}h1{font-size:clamp(32px,5vw,48px);margin:10px 0 18px}h2{font-size:26px;margin-top:36px}.editorial-note{margin:0 0 18px;padding:12px 15px;background:#f2ede5;border-left:3px solid #a4472d;font-size:15px;color:#51483f}.summary{font-size:20px;font-weight:600;color:#555}.meta{color:#777;font-size:13px;margin:18px 0 26px}.recommendations{padding-left:24px}.basis{color:#726b63;font-size:14px}footer{max-width:850px;margin:0 auto;padding:0 22px 30px;color:#777;font-size:13px}</style></head><body><main class="wrap"><nav><a href="${SITE}/">${homeLabel}</a>${altEn?`<a href="${en?altId:altEn}">${languageLabel}</a>`:''}</nav><article><div class="eyebrow">${en?'AI editorial analysis':'Laporan analisis editorial'} · ${esc(clusterName)}</div><p class="editorial-note">${esc(editorialStatement)}</p><h1>${esc(title)}</h1><p class="summary">${esc(summary)}</p><div class="meta">${en?'Generated':'Dibuat'} ${date ? new Intl.DateTimeFormat(en?'en-GB':'id-ID',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date)) : ''} · ${en?'Automated analysis based on coffee news coverage':'Analisis otomatis dari pemberitaan kopi'}</div><p>${esc(lead)}</p>${sections}<h2>${conclusionLabel}</h2><p>${esc(article.conclusion || '')}</p><h2>${recommendationLabel}</h2><ul class="recommendations">${recommendations}</ul><p class="basis"><strong>${evidenceLabel}:</strong> ${esc(article.evidence_note || '')}</p><h2>${sourceLabel}</h2><ol>${sourceLinks}</ol></article></main><footer>Kabar Kopi · Berita, data, dan analisis industri kopi</footer></body></html>`;
}

let portal = fs.readFileSync(path.join(ROOT, 'scripts/templates/kabar-kopi.html'), 'utf8');
portal = portal.replace('<!-- STATIC_PSD_TIME -->', esc(dataUpdated))
  .replace('<!-- DYNAMIC_INDUSTRY_PILLAR_ID -->', esc(industryPillarId))
  .replace('<!-- DYNAMIC_INDUSTRY_PILLAR_EN -->', esc(industryPillarEn))
  .replace('<!-- STATIC_PSD_SUMMARY -->', psdSummary)
  .replace('<!-- STATIC_BPS_SUMMARY -->', exportSummary)
  .replace('<!-- STATIC_MARKET_ARABICA -->', marketSnapshotHtml(marketArabica, '¢/lb'))
  .replace('<!-- STATIC_MARKET_ROBUSTA -->', marketSnapshotHtml(marketRobusta, 'USD/ton ekuivalen', marketDoc.robusta?.sourceDate || ''))
  .replace('<!-- STATIC_MARKET_FX -->', marketSnapshotHtml(marketFx, 'IDR/USD'))
  .replace('<!-- STATIC_USDA_MARKET_TABLE -->', psdMarketTable)
  .replace('<!-- STATIC_CALC_BASE -->', calcArabicaUsdKg.toFixed(3))
  .replace('<!-- STATIC_CALC_FX -->', String(Math.round(marketFx)))
  .replace('<!-- STATIC_EXPORT_TABLE -->', staticExportTable)
  .replace('<!-- STATIC_EXPORT_TREND -->', staticExportTrend)
  .replace('<!-- STATIC_ICO_EXPORT -->', staticIcoExport)
  .replaceAll('STATIC_ICO_EXPORT_SOURCE', esc(icoDoc?.source_url || 'https://data.ico.org/globe/'))
  .replace('STATIC_EXPORT_SOURCE', esc(exportSourceUrl))
  .replace('<!-- STATIC_HOME_TOPICS -->', topicChips)
  .replace('<!-- STATIC_HOME_EDITORIAL_PREVIEW_ID -->', homeEditorialPreview(latestPublicReport, 'id'))
  .replace('<!-- STATIC_HOME_EDITORIAL_PREVIEW_EN -->', homeEditorialPreview(latestEnglishPublicReport, 'en'))
  .replace('<!-- STATIC_TOPIC_COUNTS -->', topicRows)
  .replace('<!-- STATIC_NEWS -->', `${newsCards}<p class="source-line">Menampilkan ${fmtID(Math.min(24, directFeedArticles.length))} berita terbaru dengan tautan langsung ke penerbit dari ${fmtID(totalNews)} berita dalam feed. Arsip dan filter lengkap tersedia saat JavaScript aktif.</p>`)
  .replace('<!-- STATIC_CLUSTERS -->', analysisCards || '<p class="empty">Peta topik belum tersedia.</p>')
  .replace('<!-- STATIC_EDITORIAL_REPORTS -->', publicReports || '<p class="empty">Belum ada analisis editorial yang diterbitkan.</p>');
const feedStamp = feed.fetched || feed.updated_at || feed.fetched_at || feed.updated || '';
const stampText = feedStamp ? new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).format(new Date(feedStamp)) : 'Pembaruan feed berkala';
portal = portal.replace('Memuat kabar terbaru…', `Feed berisi ${fmtID(totalNews)} berita · diperbarui ${esc(stampText)}`)
  .replace('Mengambil berita kopi terbaru…', esc(latestNews.map(item=>item.judul).filter(Boolean).slice(0,4).join(' · ') || 'Berita kopi dari berbagai sumber'))
  .replace('Memuat feed berita…', '')
  .replace('Menghitung topik…', '')
  .replace('Memuat hasil clustering…', '')
  .replace('Memuat laporan…', '')
  .replace('Artikel disusun dari pemberitaan dan sumber yang tercantum di bawah tiap laporan.', `Pembaruan arsip: ${esc(doc.generated_at||'')} · ${reports.length} laporan editorial. Artikel merangkum berita yang dihimpun; lihat tautan sumber dan batas bukti pada setiap laporan.${esc(editorialUpdateNotice)}`);
const leadNews = latestNews.find(item => {
  const category = topicNames.get(String(item.tautan || ''));
  return category && !['Lainnya', 'Other', 'Belum diklasifikasikan', 'Unclassified'].includes(category);
});
if (leadNews) {
  const leadUrl = safeUrl(leadNews.tautan);
  const summary = leadSummary(leadNews);
  const lead = `<div class="eyebrow">Pilihan feed · ${esc(topicNames.get(String(leadNews.tautan||'')) || 'Berita kopi terbaru')}</div>${leadUrl ? `<a class="lead-link" href="${esc(leadUrl)}" target="_blank" rel="noopener noreferrer">` : ''}<h1>${esc(leadNews.judul || 'Kabar terbaru tentang kopi')}</h1>${leadUrl ? '</a>' : ''}${summary ? `<p class="lead-summary">${esc(summary)}</p>` : ''}<p class="lead-meta">${esc(leadNews.sumber || 'Sumber berita')}${leadNews.tanggal ? ` · ${esc(new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(new Date(leadNews.tanggal)))}` : ''}${sourceRouteLabel(leadUrl)}</p>`;
  portal = portal.replace('<!-- STATIC_LEAD -->', lead);
}
const latest = latestNews.slice(1).map(item => {
  const url = safeUrl(item.tautan);
  const title = esc(item.judul || 'Berita kopi');
  return `<li>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}<div class="meta">${esc(item.sumber || 'Sumber berita')}${item.tanggal ? ` <i class="dot"></i> ${esc(new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric'}).format(new Date(item.tanggal)))}` : ''}${sourceRouteLabel(url)}</div></li>`;
}).join('');
if (latest) portal = portal.replace('<!-- STATIC_HOME_LATEST -->', latest);
fs.writeFileSync(path.join(ROOT, 'index.html'), portal);
fs.writeFileSync(path.join(ROOT, 'kabar-kopi.html'), portal);
const aboutPage = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tentang Kabar Kopi: Sumber, Metode, dan Koreksi</title><meta name="description" content="Cara Kabar Kopi mengumpulkan berita, mengelompokkan tema, mengolah data, memakai AI, dan menangani koreksi."><link rel="canonical" href="${SITE}/tentang-kabar-kopi.html"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><script type="application/ld+json">{"@context":"https://schema.org","@type":"AboutPage","name":"Tentang Kabar Kopi","url":"${SITE}/tentang-kabar-kopi.html","isPartOf":{"@type":"WebSite","name":"Kabar Kopi","url":"${SITE}/"}}</script><style>body{max-width:860px;margin:50px auto;padding:0 22px;font:17px/1.75 system-ui,sans-serif;color:#29231e}h1,h2{font-family:Georgia,serif;line-height:1.2}h1{font-size:42px}h2{margin-top:34px}a{color:#704b31}li{margin:9px 0}.note{background:#f5f1eb;border-left:4px solid #a4472d;padding:14px 18px}form.contact-form label{display:block;font-weight:700;font-size:14px;margin:14px 0 5px}form.contact-form input,form.contact-form textarea{width:100%;border:1px solid #cbb9a4;border-radius:5px;padding:10px;font:inherit;background:#fff;color:#29231e;box-sizing:border-box}form.contact-form textarea{min-height:140px;resize:vertical}form.contact-form button{margin-top:16px;border:0;border-radius:5px;background:#704b31;color:#fff;font:inherit;font-weight:700;padding:11px 20px;cursor:pointer}form.contact-form button:disabled{opacity:.6;cursor:wait}#contact-status{font-size:14px;margin-top:12px}.contact-note{font-size:14px;color:#6b5d50;margin-top:8px}.hp-field{position:absolute;left:-9999px;opacity:0;height:0;overflow:hidden}.id-sec{display:block}.en-sec{display:none}html[lang="en"] .id-sec{display:none}html[lang="en"] .en-sec{display:block}.id-inline{display:inline}html[lang="en"] .id-inline{display:none}.en-inline{display:none}html[lang="en"] .en-inline{display:inline}.lang-switch{display:inline-flex;border:1px solid #cbb9a4;border-radius:5px;overflow:hidden;margin:14px 0 4px}.lang-switch button{border:0;background:#fff;padding:7px 14px;font:700 12px "DM Sans",system-ui,sans-serif;color:#6b5d50;cursor:pointer}.lang-switch button.active{background:#704b31;color:#fff}</style></head><body><p><a href="/">← Kabar Kopi</a></p><main><h1>Tentang Kabar Kopi</h1><p>Kabar Kopi mengumpulkan berita dan data tentang industri kopi, menyusun peta topik, serta menerbitkan analisis editorial publik. Kami berupaya membantu pembaca menelusuri bahan dan memahami cara angka atau tema disajikan.</p><h2>Sumber berita dan tautan</h2><p>Feed berita terbaru dihimpun otomatis dari penerbit dan menautkan pembaca langsung ke halaman sumber. Google News hanya menjadi sumber penemuan tambahan dan dibatasi maksimum 10% dari feed terbaru; item yang URL penerbitnya tidak dapat diverifikasi tetap dilabeli sebagai agregator dan tidak dipakai untuk analisis editorial otomatis. Sebagian arsip historis masih menyimpan tautan Google News ketika alamat penerbit aslinya belum dapat dipastikan; entri seperti itu ditandai sebagai tautan agregator dan tidak dihitung sebagai sumber langsung. Judul atau cuplikan bukan pengganti artikel sumber.</p><h2>Kategori, pengelompokan, dan AI</h2><p>Penentuan topik mengutamakan konteks artikel: sistem membandingkan judul dengan isi yang berhasil diambil dari sumber. Judul menjadi fallback bila isi tidak tersedia atau terlalu tipis; artikel yang belum ditinjau atau kekurangan konteks ditampilkan sebagai “Belum diklasifikasikan”; “Lainnya” hanya berisi artikel relevan yang telah diperiksa editor dan dinilai tidak cocok dengan klaster tersedia. Hasil membantu navigasi dan membaca pola cakupan, tetapi tidak menjamin relevansi sempurna, memverifikasi klaim, atau mengukur dampak ekonomi maupun opini publik. AI dapat membantu sintesis editorial. Sumber dan keterbatasan disertakan sejauh tersedia.</p><h2>Data pasar</h2><p>Harga Arabika C-Market, indikator Robusta ICO, kurs, USDA PSD, dan data perdagangan BPS memiliki sumber, unit, periode, dan jadwal pembaruan masing-masing. Indikator ICO Robusta bukan kontrak futures ICE. Data ekspor mengikuti kode HS pada dataset, sedangkan harga acuan bukan harga transaksi fisik atau harga di tingkat petani.</p><h2>MEVO Coffee Research</h2><p>Report by MEVO merupakan laporan anggota yang diunggah melalui sistem admin. Laporan tersebut terpisah dari Analisis Kopi editorial publik. Setiap report seharusnya mencantumkan periode, pemilihan isu, sumber dan kutipan yang dapat ditelusuri, metode, serta keterbatasannya. Rujukan JBI, PRISMA-S, atau PRISMA-ScR menjelaskan prinsip yang diacu; penyebutan itu tidak berarti report merupakan systematic review atau scoping review akademik formal.</p><h2>Kepentingan dan pengelolaan</h2><p>Kabar Kopi dikembangkan dalam ekosistem Q.co. Hubungan ini relevan saat konten menyebut usaha, produk, atau kegiatan yang terkait dengan ekosistem tersebut; pembaca sebaiknya menilai konteks dan sumbernya. Kabar Kopi tidak menyatakan dukungan resmi dari USDA, BPS, ICO, atau penerbit yang tautannya ditampilkan.</p><h2>Koreksi dan pembaruan</h2><p>Angka feed dan arsip dapat berubah ketika sumber memperbarui data atau proses pengolahan diperbaiki. Jika menemukan kesalahan pada angka, kategori, kutipan, atau atribusi, simpan URL dan bagian yang dimaksud lalu hubungi tim Kabar Kopi melalui kanal kontak resmi situs. Koreksi material sebaiknya mencantumkan perubahan dan tanggal pembaruan.</p><div class="note"><strong>Prinsip membaca:</strong> gunakan laporan sebagai peta informasi dan titik awal pemeriksaan. Untuk keputusan bisnis, cocokkan kembali angka dan klaim dengan sumber primer, periode, definisi, serta kondisi transaksi yang relevan.</div><hr><h1>About Kabar Kopi</h1><p>Kabar Kopi collects news and data about the coffee industry, maps recurring topics, and publishes public editorial analysis. We aim to make the underlying material and presentation of figures or themes easier to inspect.</p><h2>News sources and links</h2><p>The latest news feed is collected from publishers and links readers directly to the source pages. Google News is a supplementary discovery source capped at 10% of the latest feed; unresolved publisher URLs remain labeled as aggregator links and are excluded from automated editorial analysis. Some historical archive entries retain Google News URLs where the original publisher address could not be verified; these are labeled as aggregator links and are not counted as direct sources. Headlines and excerpts do not replace the source article.</p><h2>Classification, clustering, and AI</h2><p>Topic assignment prioritizes article context by comparing each headline with content retrieved from its source. Headlines are a fallback when content is unavailable or too thin; items awaiting review or lacking enough context are shown as “Unclassified”; “Other” is reserved for relevant articles an editor reviewed and found unsuitable for the available clusters. The classification supports navigation and coverage analysis, but does not guarantee perfect relevance, verify claims, or measure economic impact or public opinion. AI may assist editorial synthesis. Sources and limitations are shown with reports where available.</p><h2>Market data</h2><p>Arabica C-Market prices, the ICO Robusta indicator, exchange rates, USDA PSD, and BPS trade data each have their own sources, units, periods, and update schedules. The ICO Robusta indicator is not an ICE futures contract. Export figures follow the dataset’s HS codes, and reference prices are not physical transaction or farm-gate prices.</p><h2>MEVO Coffee Research</h2><p>Report by MEVO consists of member reports uploaded through the admin system and is separate from public editorial Coffee Analysis. Reports should identify the period, issue selection, traceable sources and quotations, method, and limitations. References to JBI, PRISMA-S, or PRISMA-ScR indicate principles consulted; they do not make a report a formal academic systematic or scoping review.</p><h2>Interests and stewardship</h2><p>Kabar Kopi is developed within the Q.co ecosystem. This relationship is relevant when content discusses businesses, products, or activities connected to that ecosystem; readers should consider the context and sources. Kabar Kopi does not imply official endorsement by USDA, BPS, ICO, or linked publishers.</p><h2>Corrections and updates</h2><p>Feed figures and archives may change when a source updates its data or processing is improved. For an error in a figure, classification, quotation, or attribution, keep the URL and relevant passage and contact the Kabar Kopi team through the site’s official contact channel. Material corrections should identify what changed and when.</p><div class="note"><strong>How to use this site:</strong> treat reports as an information map and a starting point for verification. For business decisions, check figures and claims against primary sources, periods, definitions, and relevant transaction conditions.</div></main></body></html>`;
const contactForm = `<form class="contact-form" id="contact-form" novalidate><input type="hidden" name="_subject" value="Pesan dari situs Kabar Kopi"><input type="hidden" name="_captcha" value="false"><input type="hidden" name="_template" value="table"><div class="hp-field" aria-hidden="true"><label>Jangan isi<input type="text" name="_honey" tabindex="-1" autocomplete="off"></label></div><label for="contact-name"><span class="id-inline">Nama</span><span class="en-inline">Name</span></label><input id="contact-name" name="name" type="text" required maxlength="120" autocomplete="name"><label for="contact-email"><span class="id-inline">Email Anda</span><span class="en-inline">Your email</span></label><input id="contact-email" name="email" type="email" required maxlength="200" autocomplete="email"><label for="contact-message"><span class="id-inline">Pesan</span><span class="en-inline">Message</span></label><textarea id="contact-message" name="message" required minlength="10" maxlength="8000"></textarea><button type="submit" id="contact-submit"><span class="id-inline">Kirim pesan</span><span class="en-inline">Send message</span></button><p id="contact-status" class="contact-note" aria-live="polite"></p></form><p class="contact-note"><span class="id-inline">Atau email langsung ke</span><span class="en-inline">Or email directly at</span> <a href="mailto:info@kabarkopi.com">info@kabarkopi.com</a>.</p>`;
const langUi = `<div class="lang-switch" role="group" aria-label="Pilih bahasa / Choose language"><button type="button" data-lang="id" class="active">ID</button><button type="button" data-lang="en">EN</button></div>`;
const langScript = `<script>
function setPageLang(l){document.documentElement.lang=l;document.querySelectorAll('.lang-switch [data-lang]').forEach(function(b){b.classList.toggle('active',b.dataset.lang===l)});try{localStorage.setItem('kabar-kopi-language',l)}catch(_){}}
try{setPageLang(localStorage.getItem('kabar-kopi-language')==='en'?'en':'id')}catch(_){setPageLang('id')}
document.querySelectorAll('.lang-switch [data-lang]').forEach(function(b){b.addEventListener('click',function(){setPageLang(b.dataset.lang)})});
</`+`script>`;
const contactScript = `<script>
document.getElementById('contact-form').addEventListener('submit',async function(e){
  e.preventDefault();
  var f=e.target,st=document.getElementById('contact-status'),btn=document.getElementById('contact-submit'),en=document.documentElement.lang==='en';
  var el=function(n){return f.elements[n]};
  if(!el('name').value.trim()||!el('email').value.trim()||el('message').value.trim().length<10){st.textContent=en?'Please complete name, email, and message (min. 10 characters).':'Mohon lengkapi nama, email, dan pesan (min. 10 karakter).';return}
  btn.disabled=true;st.textContent=en?'Sending…':'Mengirim…';
  try{
    var r=await fetch('https://formsubmit.co/ajax/kabarkopi.co%40gmail.com',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({name:el('name').value,email:el('email').value,message:el('message').value,_subject:'Pesan dari situs Kabar Kopi',_honey:el('_honey').value,_captcha:'false',_template:'table'})});
    var j=await r.json().catch(function(){return{}});
    if(r.ok&&j.success==='true'){st.textContent=en?'Message sent. Thank you — our team will reply by email.':'Pesan terkirim. Terima kasih — tim kami akan membalas lewat email.';f.reset()}
    else{st.textContent=(en?'Failed to send (':'Gagal mengirim (')+(j.message||r.status)+(en?'). Try again or email info@kabarkopi.com.':'). Coba lagi atau email info@kabarkopi.com.')}
  }catch(err){st.textContent=en?'Failed to send. Check your connection or email info@kabarkopi.com.':'Gagal mengirim. Periksa koneksi atau email info@kabarkopi.com.'}
  btn.disabled=false;
});
</`+`script>`;
const contactLinkParagraph = '<p><a href="/metodologi-analisis-konten/">Baca metodologi analisis konten dan pengelompokan berita kopi</a> · <a href="/en/content-analysis-methodology/">Read the English methodology</a> · <a href="/kontak.html">Hubungi tim Kabar Kopi</a> · <a href="mailto:info@kabarkopi.com">info@kabarkopi.com</a></p>';
fs.writeFileSync(path.join(ROOT, 'tentang-kabar-kopi.html'), aboutPage
  .replace('<p><a href="/">← Kabar Kopi</a></p>', '<p><a href="/">← Kabar Kopi</a> · <a href="/kontak.html">Kontak</a></p>'+langUi)
  .replace('<main>', '<main><div class="id-sec">')
  .replace('<hr><h1>About Kabar Kopi</h1>', '</div><div class="en-sec"><h1>About Kabar Kopi</h1>')
  .replace('</main>', contactLinkParagraph+'</div></main>')
  .replace('</body></html>', langScript+'</body></html>'));
const kontakPage = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kontak Kabar Kopi: Koreksi, Pertanyaan & Kerja Sama</title><meta name="description" content="Hubungi tim Kabar Kopi untuk koreksi, pertanyaan, atau usulan kerja sama seputar berita dan data industri kopi."><link rel="canonical" href="${SITE}/kontak.html"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><script type="application/ld+json">{"@context":"https://schema.org","@type":"ContactPage","name":"Kontak Kabar Kopi","url":"${SITE}/kontak.html","isPartOf":{"@type":"WebSite","name":"Kabar Kopi","url":"${SITE}/"}}</script><style>body{max-width:860px;margin:50px auto;padding:0 22px;font:17px/1.75 system-ui,sans-serif;color:#29231e}h1{font-family:Georgia,serif;line-height:1.2;font-size:42px}a{color:#704b31}form.contact-form label{display:block;font-weight:700;font-size:14px;margin:14px 0 5px}form.contact-form input,form.contact-form textarea{width:100%;border:1px solid #cbb9a4;border-radius:5px;padding:10px;font:inherit;background:#fff;color:#29231e;box-sizing:border-box}form.contact-form textarea{min-height:140px;resize:vertical}form.contact-form button{margin-top:16px;border:0;border-radius:5px;background:#704b31;color:#fff;font:inherit;font-weight:700;padding:11px 20px;cursor:pointer}form.contact-form button:disabled{opacity:.6;cursor:wait}#contact-status{font-size:14px;margin-top:12px}.contact-note{font-size:14px;color:#6b5d50;margin-top:8px}.hp-field{position:absolute;left:-9999px;opacity:0;height:0;overflow:hidden}.id-sec{display:block}.en-sec{display:none}html[lang="en"] .id-sec{display:none}html[lang="en"] .en-sec{display:block}.id-inline{display:inline}html[lang="en"] .id-inline{display:none}.en-inline{display:none}html[lang="en"] .en-inline{display:inline}.lang-switch{display:inline-flex;border:1px solid #cbb9a4;border-radius:5px;overflow:hidden;margin:14px 0 4px}.lang-switch button{border:0;background:#fff;padding:7px 14px;font:700 12px "DM Sans",system-ui,sans-serif;color:#6b5d50;cursor:pointer}.lang-switch button.active{background:#704b31;color:#fff}</style></head><body><p><a href="/">← Kabar Kopi</a></p>${langUi}<main><div class="id-sec"><h1>Kontak Kabar Kopi</h1><p>Punya koreksi, pertanyaan, atau usulan kerja sama seputar Kabar Kopi? Kirim pesan melalui formulir di bawah — disampaikan ke tim editor.</p></div><div class="en-sec"><h1>Contact Kabar Kopi</h1><p>Have a correction, question, or partnership proposal for Kabar Kopi? Send a message using the form below — it reaches the editorial team.</p></div>${contactForm}</main>${langScript}${contactScript}</body></html>`;
fs.writeFileSync(path.join(ROOT, 'kontak.html'), kontakPage);
const urls = [
  { loc: `${SITE}/`, lastmod: homepageLastmod },
  { loc: `${SITE}/en/`, lastmod: homepageLastmod },
  { loc: `${SITE}/tentang-kabar-kopi.html`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/kontak.html`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/metodologi-analisis-konten/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/content-analysis-methodology/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/data-tren-kopi/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/coffee-market-data/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/kalkulator-kopi/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/coffee-export-calculator/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/persyaratan-ekspor-kopi/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/export-coffee-requirements/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/harga-kopi/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/coffee-prices/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/analisis-report-kopi/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/coffee-analysis-reports/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/berita-kopi/`, lastmod: homepageLastmod },
  { loc: `${SITE}/en/coffee-news/`, lastmod: homepageLastmod },
  { loc: `${SITE}/rangkuman-pekanan/`, lastmod: doc.generated_at || '' },
  { loc: `${SITE}/en/weekly-coffee-brief/`, lastmod: doc.generated_at || '' },
];
for (const item of reports) {
  for (const language of ['id','en']) {
    if (language === 'en' && !item.article_en) continue;
    const file = fileFor(item, language);
    fs.writeFileSync(path.join(output, file), renderPage(item, language));
    urls.push({ loc: `${SITE}/analisis-kopi/${file}`, lastmod: item.generated_at || doc.generated_at || '' });
  }
}
// Publish a separate, crawlable methodology page so readers and search engines
// can inspect how article context is coded into themes and mapped to clusters.
const methodPages = [
  {
    path: 'metodologi-analisis-konten/index.html',
    url: `${SITE}/metodologi-analisis-konten/`,
    lang: 'id',
    title: 'Metodologi Analisis Konten dan Pengelompokan Berita Kopi',
    description: 'Cara Kabar Kopi membaca konteks artikel, merumuskan kode tema dengan parafrasa, mencocokkan cluster, memeriksa bukti sumber, dan mengukur mutu klasifikasi.',
    content: `<h1>Metodologi analisis konten dan pengelompokan berita</h1>
<p>Kabar Kopi menggunakan alur analisis konten berbantuan AI untuk mengelompokkan berita industri kopi. Metode ini mengambil prinsip dari penelitian analisis isi, analisis tematik, representasi makna teks, dan evaluasi klasifikasi. Penerapannya adalah metode editorial operasional; halaman ini tidak menyatakan bahwa Kabar Kopi menjalankan penelitian akademik formal atau telah memperoleh validasi ilmiah independen.</p>
<h2>Bagaimana artikel dibaca dan dikode</h2>
<ol><li><strong>Unit analisis dan ekstraksi.</strong> Satu artikel penerbit menjadi unit analisis. Sistem mencatat URL, sumber, tanggal, status ekstraksi, judul, dan konteks isi. Judul atau cuplikan feed tidak diperlakukan sebagai isi lengkap. Bila konteks tidak tersedia atau terlalu tipis, artikel ditandai untuk pemeriksaan atau pengambilan ulang.</li>
<li><strong>Relevansi dan kecocokan judul–isi.</strong> Konteks digunakan untuk menilai apakah kopi merupakan pokok berita atau sekadar disebut sepintas, dan apakah isi mendukung fokus judul. Ketidakcocokan atau ketidakpastian menyebabkan sistem abstain dari assignment otomatis.</li>
<li><strong>Kode tema berupa parafrasa.</strong> Sistem merumuskan satu kalimat dengan kata-katanya sendiri untuk menangkap proposisi utama: subjek atau aktor, tindakan/perubahan, objek, dan dampak yang didukung isi. Ini adalah kode analitis, bukan kutipan langsung. Sistem menyimpan kutipan verbatim terpisah sebagai bukti audit agar editor dapat kembali ke konteks sumber.</li>
<li><strong>Pencocokan dengan cluster.</strong> Kode tema dan konteks dibandingkan dengan cakupan serta batas setiap cluster dan contoh artikel berlabel sebelumnya. Cluster menggambarkan pokok utama artikel; kata yang sama saja tidak cukup. Bila beberapa tema relevan, cluster utama dipilih untuk navigasi dan tema sekunder dapat dicatat sebagai tag. Artikel yang menunggu pemeriksaan atau kekurangan konteks dicatat terpisah sebagai “Belum diklasifikasikan”. Label “Lainnya” hanya diberikan setelah editor memastikan artikel relevan tetapi tidak cocok dengan cluster yang tersedia.</li>
<li><strong>Penemuan topik baru dan evaluasi.</strong> Artikel yang belum cocok dapat membentuk kandidat topik untuk ditinjau. Kandidat tidak otomatis menjadi kategori publik. Kualitas perlu dinilai pada sampel keputusan editor yang mencakup tiap cluster, memakai precision, recall, F1, tingkat abstain, audit salah-klasifikasi, serta kesepakatan antarpenilai.</li></ol>
<h2>Makna “berbasis ilmiah”</h2>
<p>Pengelompokan mengikuti prosedur yang dapat dijelaskan dan diperiksa: unit analisis ditentukan; aturan pengodean dan definisi cluster ditulis; kode tema dibedakan dari bukti tekstual; ketidakpastian dapat ditahan; dan hasil harus dievaluasi terhadap label editor. Literatur ilmiah memberi dasar metodologis untuk pilihan tersebut, tetapi tidak membuktikan bahwa setiap label otomatis benar. Kinerja sistem tetap harus diukur pada data Kabar Kopi sendiri.</p>
<h2>Rujukan penelitian</h2>
<ul><li><a href="https://doi.org/10.1111/j.1468-2958.2004.tb00738.x">Krippendorff, “Reliability in Content Analysis”</a> — reliabilitas dan konsistensi pengodean isi.</li>
<li><a href="https://doi.org/10.1191/1478088706qp063oa">Braun &amp; Clarke, “Using thematic analysis in psychology”</a> — pembacaan, pengodean, peninjauan, dan pendefinisian tema.</li>
<li><a href="https://aclanthology.org/D19-1410/">Reimers &amp; Gurevych, “Sentence-BERT”</a> — representasi semantik untuk membandingkan teks berdasarkan makna.</li>
<li><a href="https://arxiv.org/abs/2203.05794">Grootendorst, “BERTopic”</a> — pemisahan representasi dokumen, clustering, dan penjelasan topik.</li>
<li><a href="https://aclanthology.org/2025.acl-long.124/">Hanley &amp; Durumeric, “Hierarchical Level-Wise News Article Clustering”</a> — pengelompokan berita pada tingkat peristiwa, narasi, dan tema.</li>
<li><a href="https://aclanthology.org/W18-5501/">Thorne et al., “The Fact Extraction and VERification Shared Task”</a> — pemisahan bukti teks dari keputusan tentang klaim.</li></ul>
<h2>Batas dan koreksi</h2><p>Parafrasa dapat salah menangkap fokus, ekstraksi dapat kehilangan konteks, dan embedding atau model bahasa dapat mencampur tema yang berdekatan. Cluster menunjukkan pola pengelompokan berita dalam feed, bukan kebenaran klaim, dampak ekonomi, atau opini publik. Pembaca dapat memeriksa tautan sumber; keputusan editor dapat mengoreksi label. <a href="/berita-kopi/">Jelajahi berita dan peta topik</a>.</p>`
  },
  {
    path: 'en/content-analysis-methodology/index.html',
    url: `${SITE}/en/content-analysis-methodology/`,
    lang: 'en',
    title: 'Coffee News Content Analysis and Clustering Methodology',
    description: 'How Kabar Kopi reads article context, writes paraphrased thematic codes, maps them to clusters, checks source evidence, and evaluates classification quality.',
    content: `<h1>Content analysis and news clustering methodology</h1>
<p>Kabar Kopi uses an AI-assisted content-analysis workflow to group coffee-industry news. It draws on research in content analysis, thematic analysis, semantic text representation, and classification evaluation. This is an operational editorial method; it is not a claim that Kabar Kopi conducts formal academic research or has independently validated every label.</p>
<h2>How articles are read and coded</h2>
<ol><li><strong>Unit of analysis and extraction.</strong> A publisher article is the unit of analysis. The system records its URL, source, date, extraction status, headline, and available context. A headline or feed snippet is not treated as the full article. Thin or unavailable context is held for review or a retrieval retry.</li>
<li><strong>Relevance and headline–body alignment.</strong> The article context is used to decide whether coffee is central or incidental and whether the body supports the headline’s focus. Mismatch or uncertainty prevents automatic assignment.</li>
<li><strong>Paraphrased thematic code.</strong> The system writes one sentence in its own words to capture the central proposition: actor or subject, action or change, object, and supported impact. This is an analytical code, not a direct quotation. A separate verbatim source passage is retained as audit evidence so an editor can trace the interpretation back to the article.</li>
<li><strong>Cluster mapping.</strong> The thematic code and article context are compared with each cluster’s scope, exclusions, and previously labeled examples. A shared word alone is insufficient. One primary cluster supports navigation; secondary themes may be tags. Items awaiting review or lacking enough context are recorded separately as “Unclassified”. “Other” is assigned only after an editor confirms that an article is relevant but does not fit the available clusters.</li>
<li><strong>New topics and evaluation.</strong> Unmatched articles may form candidate topics for review; candidates do not automatically become public categories. Quality should be measured on an editor-labeled sample across clusters using precision, recall, F1, abstention rate, error audits, and inter-coder agreement.</li></ol>
<h2>What “research-informed” means</h2><p>The workflow uses explainable and auditable steps: define the unit, document coding rules and cluster scopes, separate thematic interpretation from textual evidence, allow abstention, and evaluate results against editor labels. Scientific literature informs these choices; it does not prove that every automated label is correct. Performance must be measured on Kabar Kopi’s own data.</p>
<h2>Research references</h2>
<ul><li><a href="https://doi.org/10.1111/j.1468-2958.2004.tb00738.x">Krippendorff, “Reliability in Content Analysis”</a> — reliability and consistency in content coding.</li>
<li><a href="https://doi.org/10.1191/1478088706qp063oa">Braun &amp; Clarke, “Using thematic analysis in psychology”</a> — reading, coding, reviewing, and defining themes.</li>
<li><a href="https://aclanthology.org/D19-1410/">Reimers &amp; Gurevych, “Sentence-BERT”</a> — semantic representations for comparing text by meaning.</li>
<li><a href="https://arxiv.org/abs/2203.05794">Grootendorst, “BERTopic”</a> — separating document representation, clustering, and topic description.</li>
<li><a href="https://aclanthology.org/2025.acl-long.124/">Hanley &amp; Durumeric, “Hierarchical Level-Wise News Article Clustering”</a> — news grouping at event, narrative, and theme levels.</li>
<li><a href="https://aclanthology.org/W18-5501/">Thorne et al., “The Fact Extraction and VERification Shared Task”</a> — separating textual evidence from claim decisions.</li></ul>
<h2>Limits and corrections</h2><p>A paraphrase can misstate an article’s focus, extraction can omit context, and language models or embeddings can conflate neighboring themes. Clusters describe coverage patterns in the feed; they do not verify claims or measure economic impact or public opinion. Readers can inspect source links, and editors can correct assignments. <a href="/en/coffee-news/">Explore news and topic maps</a>.</p>`
  }
];
const methodStyle = 'body{max-width:900px;margin:42px auto;padding:0 22px;font:17px/1.72 system-ui,sans-serif;color:#29231e}h1,h2{font-family:Georgia,serif;line-height:1.2}h1{font-size:clamp(32px,5vw,46px)}h2{margin-top:32px}a{color:#704b31}li{margin:10px 0}.note{background:#f5f1eb;border-left:4px solid #a4472d;padding:14px 18px}';
for (const page of methodPages) {
  const destination = path.join(ROOT, page.path);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const alternates = methodPages.map(other => `<link rel="alternate" hreflang="${other.lang}" href="${other.url}">`).join('');
  const html = `<!doctype html><html lang="${page.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${page.title}</title><meta name="description" content="${page.description}"><link rel="canonical" href="${page.url}">${alternates}<link rel="icon" type="image/svg+xml" href="/favicon.svg"><script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":${JSON.stringify(page.title)},"description":${JSON.stringify(page.description)},"url":${JSON.stringify(page.url)},"about":[{"@type":"Thing","name":"Content analysis"},{"@type":"Thing","name":"News clustering"}],"isPartOf":{"@type":"WebSite","name":"Kabar Kopi","url":"${SITE}/"}}</script><style>${methodStyle}</style></head><body><p><a href="${page.lang === 'en' ? '/en/' : '/'}">← ${page.lang === 'en' ? 'Kabar Kopi' : 'Kabar Kopi'}</a></p><main>${page.content}</main></body></html>`;
  fs.writeFileSync(destination, html);
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(entry => `  <url><loc>${entry.loc}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod.slice(0,10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT,'sitemap.xml'),sitemap);
console.log(`Generated ${urls.length - 1} editorial pages and sitemap.`);
// The editorial-page generator rebuilds both homepages from the template, so
// immediately restore the crawlable coffee-price charts from the canonical data.
require('./render-static-coffee-price-chart.js');

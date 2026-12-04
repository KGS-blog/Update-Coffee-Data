// Guard against the root homepage and the legacy /kabar-kopi.html URL drifting apart.
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = filename => fs.readFileSync(path.join(root, filename), "utf8");
const home = read("index.html");
const legacy = read("kabar-kopi.html");
if (home !== legacy) {
  console.error("Kabar Kopi entrypoints differ: index.html serves / while kabar-kopi.html is also public. Rebuild both from scripts/templates/kabar-kopi.html and render headlines into both before publishing.");
  process.exit(1);
}
const hasMasterSnapshot = fs.existsSync(path.join(root, 'data', 'master_harga_terkini.json'))
  && JSON.parse(fs.readFileSync(path.join(root, 'data', 'master_harga_terkini.json'), 'utf8')).segmen?.length > 0;
if (hasMasterSnapshot) {
  const cardCount = (home.match(/class="master-price-card"/g) || []).length;
  const rowCount = (home.match(/class="master-price-row/g) || []).length;
  if (cardCount < 1 || rowCount < 1) {
    console.error(`Homepage master price cards are missing (found ${cardCount} card(s), ${rowCount} row(s)). Render scripts/render-master-price-table.js before publishing.`);
    process.exit(1);
  }
} else {
  const chartCount = (home.match(/class="price-chart price-chart-combined"/g) || []).length;
  const seriesCount = (home.match(/class="overview-series"/g) || []).length;
  if (home.includes('<!-- STATIC_PRICE_CHART -->') || chartCount !== 1 || seriesCount !== 4) {
    console.error(`Homepage coffee-price chart is missing or incomplete (found ${chartCount} combined chart(s), ${seriesCount}/4 series). Render scripts/render-static-coffee-price-chart.js before publishing.`);
    process.exit(1);
  }
}
console.log("Kabar Kopi root and /kabar-kopi.html are synchronized.");

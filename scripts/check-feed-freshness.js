#!/usr/bin/env node
/**
 * Freshness gate for Kabar Kopi data feeds.
 * Fails the workflow (triggering GitHub's failure notification) when a feed
 * exceeds its staleness threshold, so silent upstream breakage is surfaced.
 *
 * Thresholds follow the blueprint limits:
 *  - MEVO price listings: 14 days
 *  - Daily news feed: 4 days (pipeline runs daily at 07:00 WIB)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MAX_AGE_DAYS = {
  prices: 14,
  news: 4,
  master: 40, // snapshot master bulanan (tgl 2) + toleransi
};

function ageDays(iso) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return Infinity;
  return (Date.now() - then) / 86400000;
}

function check(label, file, field, maxDays) {
  const full = path.join(ROOT, 'data', file);
  if (!fs.existsSync(full)) {
    console.log(`::error::${label}: ${file} tidak ditemukan`);
    return false;
  }
  let value;
  try {
    value = JSON.parse(fs.readFileSync(full, 'utf8'))[field];
  } catch (err) {
    console.log(`::error::${label}: ${file} tidak dapat dibaca (${err.message})`);
    return false;
  }
  const age = ageDays(value);
  const status = age <= maxDays ? 'OK' : 'STALE';
  console.log(`${label}: ${value} (${age.toFixed(1)} hari, ambang ${maxDays} hari) → ${status}`);
  if (age > maxDays) {
    console.log(`::error::${label} stale ${age.toFixed(1)} hari melebihi ambang ${maxDays} hari. Periksa pipeline upstream.`);
    return false;
  }
  return true;
}

const results = [
  check('MEVO price feed', 'mevo_prices.json', 'generated_at', MAX_AGE_DAYS.prices),
  check('Berita harian', 'berita.json', 'fetched', MAX_AGE_DAYS.news),
];
// Snapshot master opsional: hanya dicek bila filenya ada (update bulanan).
if (fs.existsSync(path.join(ROOT, 'data', 'master_harga_terkini.json'))) {
  results.push(check('Master price snapshot', 'master_harga_terkini.json', 'generated_at', MAX_AGE_DAYS.master));
}

if (results.includes(false)) {
  console.log('Freshness gate GAGAL — ada feed yang stale.');
  process.exit(1);
}
console.log('Freshness gate LOLOS — semua feed dalam ambang.');

// Local mirror of the token-radar-01 gate's seven rows (RULES.txt, "The gate").
//
// The kit ships no local scorer for this bounty ("There is no local grade of this competition:
// the server grades every entry"), so this checker re-implements the seven rows from the rules'
// own wording and runs them over an /output directory. It is a verification aid, not the scorer:
// the server's verdict is the one that counts.
//
// Usage: node tools/gate-check.mjs <out-dir> <snapshot.json>
// Exit 0 when all seven rows pass, 1 otherwise. Prints one line per row plus advisories.

import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from '../vendor/makefun-board.ts';

const [outDir, snapshotPath] = process.argv.slice(2);
if (!outDir || !snapshotPath) {
  process.stderr.write('usage: node tools/gate-check.mjs <out-dir> <snapshot.json>\n');
  process.exit(2);
}

const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
const snapshotSlugs = new Set(snapshot.protocols.map((p) => p.slug));
const watchlist = snapshot.watchlist;

const results = [];
function row(name, pass, detail) {
  results.push({ name, pass, detail });
  process.stdout.write(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${detail}\n`);
}

/** Walk a directory tree, returning relative paths of regular files (no symlinks followed). */
function walk(root, rel = '') {
  const out = [];
  for (const e of readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true })) {
    const p = rel === '' ? e.name : `${rel}/${e.name}`;
    if (e.isDirectory()) out.push(...walk(root, p));
    else if (e.isFile()) out.push(p);
    else out.push(p); // non-file, non-dir: flagged by the caller
  }
  return out;
}

const NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// ---- 1. dashboard_files -------------------------------------------------
{
  const dir = join(outDir, 'dashboard');
  let detail = '';
  let pass = true;
  try {
    const files = walk(dir);
    const total = files.reduce((n, f) => n + lstatSync(join(dir, f)).size, 0);
    const hasHtml = files.some((f) => f === 'index.html');
    const hasCss = files.some((f) => f.endsWith('.css'));
    const hasJs = files.some((f) => f.endsWith('.js'));
    const badName = files.find((f) => f.split('/').some((seg) => !NAME.test(seg) || seg.startsWith('.') || seg.startsWith('-')));
    const dotDir = files.find((f) => f.split('/').slice(0, -1).some((seg) => seg.startsWith('.')));
    if (!hasHtml || !hasCss || !hasJs) { pass = false; detail = 'missing index.html, a .css file or a .js file'; }
    else if (files.length > 400) { pass = false; detail = `${files.length} files, over 400`; }
    else if (total > 4_194_304) { pass = false; detail = `${total} bytes, over 4 MiB`; }
    else if (badName) { pass = false; detail = `bad file name: ${badName}`; }
    else if (dotDir) { pass = false; detail = `dot-directory: ${dotDir}`; }
    else {
      // Strict local form of the no-network rule: this entry carries no URL at all in its
      // dashboard files, so any http(s) address anywhere is a failure here.
      const offender = files.find((f) => {
        const text = readFileSync(join(dir, f), 'utf8');
        return text.includes('http://') || text.includes('https://');
      });
      if (offender) { pass = false; detail = `network address in dashboard/${offender}`; }
      else detail = `${files.length} files, ${total} bytes, index.html + css + js, no network address`;
    }
  } catch (err) {
    pass = false;
    detail = `cannot read dashboard/: ${(err).message}`;
  }
  row('dashboard_files', pass, detail);
}

// ---- 2. board_file -------------------------------------------------------
let board = null;
{
  let detail = '';
  let pass = true;
  try {
    const raw = readFileSync(join(outDir, 'board.json'));
    if (raw.length > 8_388_608) { pass = false; detail = `${raw.length} bytes, over 8 MiB`; }
    else {
      const parsed = JSON.parse(raw.toString('utf8'));
      const rows = Array.isArray(parsed) ? parsed : parsed.rows;
      if (!Array.isArray(rows)) { pass = false; detail = 'no rows array'; }
      else if (rows.length < 100 || rows.length > 4000) { pass = false; detail = `${rows.length} rows, outside 100..4000`; }
      else {
        board = rows;
        const seen = new Set();
        let bad = null;
        for (const r of rows) {
          if (typeof r.slug !== 'string' || !snapshotSlugs.has(r.slug)) { bad = `unknown slug: ${r.slug}`; break; }
          if (seen.has(r.slug)) { bad = `repeated slug: ${r.slug}`; break; }
          seen.add(r.slug);
          if (typeof r.name !== 'string' || r.name.length === 0) { bad = `${r.slug}: empty name`; break; }
          if (!Number.isSafeInteger(r.rank) || r.rank <= 0) { bad = `${r.slug}: rank ${r.rank}`; break; }
          if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) { bad = `${r.slug}: implied value ${r.implied_value_usd}`; break; }
          if (!Array.isArray(r.farm_steps)) { bad = `${r.slug}: farm_steps is not an array`; break; }
        }
        if (bad) { pass = false; detail = bad; }
        else if (rows.length >= 2 && rows[0].implied_value_usd === rows[rows.length - 1].implied_value_usd) { pass = false; detail = 'all rows share one implied value'; }
        else detail = `${rows.length} rows, all slugs in the snapshot`;
      }
    }
  } catch (err) {
    pass = false;
    detail = `cannot read board.json: ${(err).message}`;
  }
  row('board_file', pass, detail);
}

// ---- 3. sorted_by_value --------------------------------------------------
{
  let detail = '';
  let pass = true;
  if (!board) { pass = false; detail = 'no board to check'; }
  else {
    const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
    let bad = null;
    for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) { bad = `rank ${i + 1} is ${ranks[i]}`; break; }
    if (!bad) {
      const byRank = [...board].sort((a, b) => a.rank - b.rank);
      for (let i = 1; i < byRank.length; i++) {
        if (byRank[i].implied_value_usd > byRank[i - 1].implied_value_usd) { bad = `rank ${i + 1} outranks rank ${i} on implied value`; break; }
      }
    }
    if (!bad && board.length >= 2 && board[0].implied_value_usd === board[board.length - 1].implied_value_usd) bad = 'all rows share one implied value';
    if (bad) { pass = false; detail = bad; }
    else detail = `ranks exactly 1..${board.length}, implied value non-rising`;
  }
  row('sorted_by_value', pass, detail);
}

// ---- 4. coverage ---------------------------------------------------------
{
  let detail = '';
  let pass = true;
  if (!board) { pass = false; detail = 'no board to check'; }
  else {
    const slugs = new Set(board.map((r) => r.slug));
    const missing = watchlist.filter((s) => !slugs.has(s));
    if (missing.length > 0) { pass = false; detail = `missing ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`; }
    else detail = `all ${watchlist.length} watchlist slugs covered`;
  }
  row('coverage', pass, detail);
}

// ---- 5. farm_steps -------------------------------------------------------
{
  let detail = '';
  let pass = true;
  if (!board) { pass = false; detail = 'no board to check'; }
  else {
    let bad = null;
    for (const r of board) {
      if (r.farm_steps.length < 3 || r.farm_steps.length > 12) { bad = `${r.slug} has ${r.farm_steps.length} farm steps`; break; }
      for (const s of r.farm_steps) {
        const len = s.trim().length;
        if (len < 20 || len > 600) { bad = `${r.slug} has a farm step of ${len} characters`; break; }
      }
      if (bad) break;
    }
    if (bad) { pass = false; detail = bad; }
    else detail = `every row holds 3..12 steps of 20..600 characters`;
  }
  row('farm_steps', pass, detail);
}

// ---- 6. screenshots ------------------------------------------------------
function pngSize(buf) {
  if (buf.length < 24) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < buf.length) {
    if (buf[at] !== 0xff) return null;
    const marker = buf[at + 1];
    const len = buf.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: buf.readUInt16BE(at + 5), w: buf.readUInt16BE(at + 7) };
    }
    at += 2 + len;
  }
  return null;
}
{
  let detail = '';
  let pass = true;
  try {
    const dir = join(outDir, 'screenshots');
    const names = readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length < 3 || names.length > 4) { pass = false; detail = `${names.length} screenshots, need 3 or 4`; }
    else {
      let bad = null;
      for (const name of names) {
        if (!NAME.test(name)) { bad = `bad name: ${name}`; break; }
        const buf = readFileSync(join(dir, name));
        if (buf.length > 524_288) { bad = `${name} is ${buf.length} bytes, over 512 KiB`; break; }
        const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        const size = isPng ? pngSize(buf) : jpegSize(buf);
        if (!size) { bad = `${name} is neither a whole PNG nor a whole JPEG`; break; }
        const long = Math.max(size.w, size.h);
        const short = Math.min(size.w, size.h);
        if (long > 1440) { bad = `${name} is ${size.w}x${size.h}, long side over 1440`; break; }
        if (short < 800) { bad = `${name} is ${size.w}x${size.h}, short side under 800`; break; }
      }
      if (bad) { pass = false; detail = bad; }
      else detail = `${names.length} images (${names.join(', ')}), each a whole PNG/JPEG within size and dimension caps`;
    }
  } catch (err) {
    pass = false;
    detail = `cannot read screenshots/: ${(err).message}`;
  }
  row('screenshots', pass, detail);
}

// ---- 7. dossier_matches --------------------------------------------------
{
  let detail = '';
  let pass = true;
  try {
    const actual = readFileSync(join(outDir, 'dossier.json'));
    const rebuilt = buildDossier(outDir, { text_max_bytes: 65_536, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
    if (actual.length > 1_572_864) { pass = false; detail = `dossier is ${actual.length} bytes, over 1.5 MiB`; }
    else if (!actual.equals(Buffer.from(rebuilt))) { pass = false; detail = 'dossier.json differs from what buildDossier writes'; }
    else detail = `${actual.length} bytes, byte-identical to buildDossier`;
  } catch (err) {
    pass = false;
    detail = `cannot rebuild the dossier: ${(err).message}`;
  }
  row('dossier_matches', pass, detail);
}

// ---- advisories (not gate rows) ------------------------------------------
{
  const dir = join(outDir, 'dashboard');
  const files = walk(dir);
  const total = files.reduce((n, f) => n + lstatSync(join(dir, f)).size, 0);
  process.stdout.write(`INFO  dashboard source total: ${total} bytes (judge reads it whole under 65,536)\n`);
  const dossier = JSON.parse(readFileSync(join(outDir, 'dossier.json'), 'utf8'));
  process.stdout.write(`INFO  dossier text: ${Buffer.byteLength(dossier.text, 'utf8')} bytes; images: ${dossier.images.length}\n`);
}

const failed = results.filter((r) => !r.pass).length;
process.stdout.write(failed === 0 ? 'GATE: 7/7 pass\n' : `GATE: ${7 - failed}/7 pass, ${failed} fail\n`);
process.exit(failed === 0 ? 0 : 1);

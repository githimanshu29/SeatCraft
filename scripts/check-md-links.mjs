#!/usr/bin/env node
// Verifies every relative file link, image target, and markdown heading anchor across README.md, docs/**, and reports/**.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const files = execFileSync('git', ['ls-files', 'README.md', 'docs/', 'reports/'], {
  encoding: 'utf8',
})
  .split(/\r?\n/)
  .filter((f) => f.endsWith('.md'));

function githubSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s/g, '-');
}

const anchorCache = new Map();
function getAnchors(mdPath) {
  if (anchorCache.has(mdPath)) return anchorCache.get(mdPath);
  const anchors = new Set();
  const counts = new Map();
  let inFence = false;
  for (const line of fs.readFileSync(mdPath, 'utf8').split(/\r?\n/)) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^#{1,6}\s+(.+?)\s*#*$/.exec(line);
    if (!m) continue;
    const base = githubSlug(m[1]);
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    anchors.add(seen === 0 ? base : `${base}-${seen}`);
  }
  anchorCache.set(mdPath, anchors);
  return anchors;
}

const linkRe = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
let checked = 0;
const broken = [];

for (const md of files) {
  const dir = path.dirname(md);
  const lines = fs.readFileSync(md, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const m of line.matchAll(linkRe)) {
      const raw = m[1];
      if (/^(https?:\/\/|mailto:)/i.test(raw)) continue;
      checked++;
      const hashIdx = raw.indexOf('#');
      const relTarget = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
      const frag = hashIdx >= 0 ? raw.slice(hashIdx + 1) : '';
      const resolved = relTarget ? path.normalize(path.join(dir, relTarget)) : md;
      if (!fs.existsSync(resolved)) {
        broken.push(`${md}:${idx + 1} -> missing target ${raw} (resolved ${resolved})`);
        continue;
      }
      if (frag && resolved.endsWith('.md') && fs.statSync(resolved).isFile()) {
        if (!getAnchors(resolved).has(frag.toLowerCase())) {
          broken.push(`${md}:${idx + 1} -> missing anchor #${frag} in ${resolved}`);
        }
      }
    }
  });
}

console.log(`Checked ${checked} relative links/images across ${files.length} markdown files.`);
if (broken.length > 0) {
  for (const err of broken) console.error(`BROKEN: ${err}`);
  process.exit(1);
}
console.log('All relative links, images, and heading anchors resolved.');

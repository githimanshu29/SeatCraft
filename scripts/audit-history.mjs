#!/usr/bin/env node
// Audits git history against the assessment's evidence rules. Read-only (never modifies commit dates or rewrites history).
// Usage: node scripts/audit-history.mjs [--strict] [--received-on YYYY-MM-DD]
import { execFileSync } from 'node:child_process';

function parseArgs(argv) {
  let strict = false;
  let receivedOn = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--strict') {
      strict = true;
    } else if (arg === '--received-on') {
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) {
        console.error('Error: --received-on requires a YYYY-MM-DD date value.');
        process.exit(2);
      }
      receivedOn = val;
      i++;
    } else if (arg.startsWith('--received-on=')) {
      receivedOn = arg.slice('--received-on='.length);
      if (!receivedOn) {
        console.error('Error: --received-on= requires a YYYY-MM-DD date value.');
        process.exit(2);
      }
    } else if (arg === '-h' || arg === '--help') {
      console.log('Usage: node scripts/audit-history.mjs [--strict] [--received-on YYYY-MM-DD]');
      process.exit(0);
    } else {
      console.error(`Error: unknown argument "${arg}".`);
      process.exit(2);
    }
  }

  if (receivedOn !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn)) {
      console.error(`Error: invalid --received-on date "${receivedOn}". Expected YYYY-MM-DD.`);
      process.exit(2);
    }
    const [y, m, d] = receivedOn.split('-').map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d));
    if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) {
      console.error(`Error: invalid calendar date "${receivedOn}" for --received-on.`);
      process.exit(2);
    }
  }

  return { strict, receivedOn };
}

const { strict, receivedOn } = parseArgs(process.argv.slice(2));

let hasHead = true;
try {
  execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { stdio: 'ignore' });
} catch {
  hasHead = false;
}

if (!hasHead) {
  console.log('Commits: 0  RED: 0  GREEN: 0  REFACTOR: 0  HARDEN: 0');
  console.log('With AI co-author trailer: 0  Without (declared human or missing): 0');
  console.log('Earliest commit: none (repository has no commits yet).');
  console.log('\nNote: Git timestamp checks audit recorded metadata only, not cryptographic proof of when a commit was created.');
  if (strict) {
    console.error('\nFindings (1):\n- Repository has no commits yet.');
    process.exit(1);
  }
  process.exit(0);
}

const SEP = '\x1e', F = '\x1f';
const raw = execFileSync(
  'git',
  ['log', '--reverse', `--format=%H${F}%aI${F}%cI${F}%an${F}%B${SEP}`],
  { encoding: 'utf8' },
);
const commits = raw
  .split(SEP)
  .map((s) => s.replace(/^\n/, ''))
  .filter((s) => s.trim())
  .map((s) => {
    const [hash, authorDate, committerDate, author, ...rest] = s.split(F);
    return {
      hash,
      authorDate,
      committerDate,
      author,
      message: rest.join(F).replace(/\s+$/, '') + '\n',
    };
  });

const headerRe = /^(feat|fix|test|refactor|perf|docs|build|ci|chore|style|revert)(\(([a-z0-9-]+)\))?!?: .+/;
const trailerRe = /^Co-authored-by: .+ <AI@users\.noreply\.github\.com>$/;
const findings = [];
const stats = { total: commits.length, red: 0, green: 0, refactor: 0, harden: 0, aiCoAuthored: 0, human: 0 };
const lastRed = new Map();
const lastGreen = new Map();

function checkDateAgainstReceipt(commit, label, isoStr, receiptYmd) {
  const short = commit.hash.slice(0, 7);
  const header = commit.message.split('\n')[0].slice(0, 50);
  const parsedMs = Date.parse(isoStr);
  if (Number.isNaN(parsedMs)) {
    findings.push(`${short} ${header} :: invalid ${label} timestamp "${isoStr}"`);
    return;
  }
  const recordedCalendarDate = isoStr.slice(0, 10);
  if (recordedCalendarDate < receiptYmd) {
    findings.push(
      `${short} ${header} :: ${label} date (${isoStr}) is earlier than --received-on ${receiptYmd}`,
    );
  } else if (parsedMs < Date.parse(`${receiptYmd}T00:00:00Z`)) {
    findings.push(
      `${short} ${header} :: ${label} UTC instant (${isoStr}) falls before ${receiptYmd}T00:00:00Z (verify timezone against exact assessment receipt time)`,
    );
  }
}

commits.forEach((c, i) => {
  const lines = c.message.split('\n');
  const header = lines[0];
  const short = c.hash.slice(0, 7);
  const warn = (msg) => findings.push(`${short} ${header.slice(0, 50)} :: ${msg}`);
  const m = headerRe.exec(header);
  if (!m) {
    warn('subject is not a conventional commit');
  } else {
    const type = m[1], scope = m[3] ?? '-';
    const tdd = (lines.find((l) => /^TDD: (RED|GREEN|REFACTOR|HARDEN)$/.test(l)) ?? '').replace('TDD: ', '');

    if (['test', 'feat', 'fix', 'perf', 'refactor'].includes(type) && !tdd) warn(`${type} commit has no TDD: line`);
    if (tdd === 'RED') {
      stats.red++;
      lastRed.set(scope, i);
      if (!lines.some((l) => l.startsWith('Failure: '))) warn('RED without Failure: line');
    }
    if (tdd === 'HARDEN') stats.harden++;
    if (tdd === 'GREEN') {
      stats.green++;
      const r = lastRed.get(scope);
      if (r === undefined) warn(`GREEN with no earlier RED in scope "${scope}"`);
      else if (i - r > 6) warn(`nearest RED in scope "${scope}" is ${i - r} commits earlier; behaviours should be one RED -> one GREEN`);
      lastGreen.set(scope, i);
    }
    if (tdd === 'REFACTOR') {
      stats.refactor++;
      if (!lastGreen.has(scope)) warn(`REFACTOR with no earlier GREEN in scope "${scope}"`);
    }
  }

  const t = lines.findIndex((l) => l.startsWith('Co-authored-by:'));
  if (t >= 0) {
    stats.aiCoAuthored++;
    const okLayout = t >= 3 && lines[t - 1] === '' && lines[t - 2] === '' && lines[t - 3] !== '';
    if (!okLayout) warn('trailer is not preceded by exactly two empty lines');
    if (!lines.slice(t).filter(Boolean).every((l) => trailerRe.test(l))) warn('malformed Co-authored-by trailer');
  } else {
    stats.human++;
  }

  if (Number.isNaN(Date.parse(c.authorDate))) warn(`invalid author date "${c.authorDate}"`);
  if (Number.isNaN(Date.parse(c.committerDate))) warn(`invalid committer date "${c.committerDate}"`);
  if (i > 0 && new Date(c.authorDate) < new Date(commits[i - 1].authorDate)) {
    warn('author date earlier than previous commit (history rewritten?)');
  }
  if (receivedOn !== null) {
    checkDateAgainstReceipt(c, 'author', c.authorDate, receivedOn);
    checkDateAgainstReceipt(c, 'committer', c.committerDate, receivedOn);
  }
});

console.log(`Commits: ${stats.total}  RED: ${stats.red}  GREEN: ${stats.green}  REFACTOR: ${stats.refactor}  HARDEN: ${stats.harden}`);
console.log(`With AI co-author trailer: ${stats.aiCoAuthored}  Without (declared human or missing): ${stats.human}`);
if (commits.length) {
  const first = commits[0];
  const last = commits.at(-1);
  console.log(`Earliest commit (${first.hash.slice(0, 7)}): authorDate=${first.authorDate}  committerDate=${first.committerDate}`);
  console.log(`Latest commit   (${last.hash.slice(0, 7)}): authorDate=${last.authorDate}  committerDate=${last.committerDate}`);
  if (receivedOn !== null) {
    console.log(`Receipt-date check (--received-on ${receivedOn}): compared recorded author and committer dates.`);
  }
}
console.log(findings.length ? `\nFindings (${findings.length}):\n- ${findings.join('\n- ')}` : '\nNo findings.');
console.log('\nReview commits listed under "Without" yourself: every AI-assisted commit needs its trailer.');
console.log('Note: Git timestamp checks verify recorded metadata only; they are compliance checks, not cryptographic proof of commit creation time.');
if (strict && findings.length) process.exit(1);

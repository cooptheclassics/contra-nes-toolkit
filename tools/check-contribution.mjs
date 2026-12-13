// SPDX-License-Identifier: 0BSD
// Run with Node 24.10+ in a clean kit checkout. No imports outside Node, no uploads.
import { execFileSync } from 'node:child_process';

const maxFile = 1024 * 1024;
const maxTotal = 32 * maxFile;
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const allowed = /(?:^|\/)(?:license|notice|authors|readme|makefile|dockerfile|cargo\.lock|go\.sum|go\.mod|\.gitignore|\.gitattributes|\.editorconfig|\.dockerignore|[^/]+\.(?:md|mdx|txt|rst|adoc|json|jsonc|toml|yaml|yml|ini|cfg|xml|csv|tsv|lua|py|rs|go|c|cc|cpp|cxx|h|hpp|cs|java|kt|swift|zig|gd|js|mjs|cjs|ts|tsx|jsx|html|css|sh|bat|cmd|ps1|cmake))$/i;
const privatePath = /(?:^|\/)(?:\.env|\.ssh|\.npmrc|\.pypirc|id_rsa|id_ed25519|credentials?|secrets?|bios|roms?|isos?|dumps?|savestates?|ghidra(?:[_-]project)?|decomp|disasm)(?:[./]|$)|^(?:game|assets?|saves?)\/|(?:^|[./_-])(?:decompiled|decompilation|disassembly|pseudocode)(?:[./_-]|$)/i;
const blockedSuffix = /\.(?:bin|cue|iso|img|rom|bios|sav|srm|state\d*|mcr|mcd|chd|pbp|z64|n64|v64|nes|sfc|smc|gba|pak|zip|rar|7z|tar|gz|exe|dll|so|o|asm|gpr|gzf|i64|idb|p12|key|pem|png|jpg|jpeg|webp|gif|bmp|wav|ogg|mp3)(?:[./]|$)/i;
const secret = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|\b(?:gh[pousr]_\w{20,}|github_pat_\w{20,}|(?:AKIA|ASIA)[A-Z0-9]{16}|sk-[\w-]{24,}|xox[baprs]-[\w-]{16,}|Bearer [\w.-]{20,})\b|(?:password|api[_-]?key|access[_-]?token|client[_-]?secret)["']?[ \t]*[:=][ \t]*(?:["'][^"'\r\n]{6,}["']|[\w+/-]{16,})/i;

// Conservative heuristics only. Never include matched text in a finding.
export function checkFile(path, bytes) {
  const issues = [];
  if (/^library\.json(?:\.sig)?$/i.test(path)) issues.push('Signed catalog files are reserved for maintainers');
  if (/[\\:\p{C}]/u.test(path) || path.split('/').some(part => !part || part === '.' || part === '..')) {
    issues.push('Invalid path');
  }
  if (privatePath.test(path) || blockedSuffix.test(path) || secret.test(path)) {
    issues.push('Restricted path or file type');
  } else if (!allowed.test(path)) {
    issues.push('Only recognized source, documentation and configuration files are accepted');
  }
  if (bytes.byteLength > maxFile) return [...issues, 'File exceeds 1 MiB'];
  let text;
  try {
    text = utf8.decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return [...issues, 'Expected UTF-8 text'];
  }
  if (/[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f]/.test(text) || /^(?:MZ|PS-X EXE|NES\x1a)/.test(text)) {
    issues.push('Binary data');
  }
  if (/^version https?:\/\/git-lfs\.github\.com\/spec\//m.test(text)) issues.push('Git LFS pointer');
  if (secret.test(text)) issues.push('Possible credential');
  if (/(?:\b(?:0x)?[0-9a-f]{2}[\s,]+){32}|[a-z0-9+/]{512}|(?:^[a-z0-9+/]{60,80}\r?\n){4}|data:[\w/+.-]+;base64,/im.test(text)) {
    issues.push('Possible encoded data or byte dump');
  }
  if (/\b(?:FUN|sub)_[0-9a-f]{6,}\s*\(|\bundefined[1248]\s+[\w*]+|\bdecompiled (?:by|with|using)\b|\b(?:Ghidra|Hex-Rays) (?:decompiler|pseudocode) output|^[ \t]*(?:0x)?[0-9a-f]{6,16}:?[ \t]+(?:[0-9a-f]{2} ){3,}/im.test(text)) {
    issues.push('Possible decompiler output or disassembly');
  }
  return issues;
}

function git(args, input) {
  try {
    return execFileSync('git', ['--no-lazy-fetch', '--no-replace-objects', '--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
      input, stdio: 'pipe', windowsHide: true, timeout: 30000, maxBuffer: maxTotal + maxFile
    });
  } catch {
    throw Error('Could not read the local index. Run inside a complete checkout with Git supporting --no-lazy-fetch.');
  }
}

function records(args) {
  return utf8.decode(git(args)).split('\0').slice(0, -1);
}

// Read Git objects, never working tree paths or filter output. Deletions add no data.
export function readIndex(stagedOnly = false) {
  const selected = stagedOnly ? new Set(records(['diff', '--cached', '--name-only', '-z', '--no-relative',
    '--no-renames', '--no-ext-diff', '--no-textconv', '--ignore-submodules=none', '--diff-filter=d', '--'])) : null;
  const entries = [];
  for (const record of records(['ls-files', '--stage', '--full-name', '-z', '--', ':/'])) {
    const tab = record.indexOf('\t');
    const path = record.slice(tab + 1);
    if (selected && !selected.has(path)) continue;
    const match = /^100(?:644|755) ([0-9a-f]{40,64}) 0$/.exec(record.slice(0, tab));
    if (!match) throw Error('Remove symlinks and submodules and resolve conflicts before checking.');
    entries.push({ path, hash: match[1] });
  }
  if (selected && selected.size !== entries.length) throw Error('Incomplete index. Check staged paths.');
  if (entries.length > 4096) throw Error('More than 4096 files. Reduce the export size.');
  const files = new Map();
  if (!entries.length) return files;
  const ids = entries.map(entry => entry.hash + '\n').join('');
  const headers = utf8.decode(git(['cat-file', '--batch-check'], ids)).split('\n');
  let total = 0;
  for (const [index, entry] of entries.entries()) {
    const [hash, type, size] = headers[index].split(' ');
    if (hash !== entry.hash || type !== 'blob' || !/^\d+$/.test(size)) throw Error('Missing Git blob.');
    entry.size = Number(size);
    total += entry.size;
    if (entry.size > maxFile || total > maxTotal) throw Error('Limit exports to 1 MiB per file and 32 MiB total.');
  }
  const batch = git(['cat-file', '--batch'], ids);
  let offset = 0;
  for (const [index, entry] of entries.entries()) {
    const start = offset + headers[index].length + 1;
    const end = start + entry.size;
    if (batch.toString('ascii', offset, start) !== headers[index] + '\n' || batch[end] !== 10) {
      throw Error('Incomplete Git object data.');
    }
    files.set(entry.path, batch.subarray(start, end));
    offset = end + 1;
  }
  return files;
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--all')) throw Error('Usage: node check-contribution.mjs [--all]');
    const files = readIndex(!args.length);
    let blocked = 0;
    for (const [path, bytes] of files) {
      const issues = checkFile(path, bytes);
      if (!issues.length) continue;
      const label = secret.test(path) || /\p{C}/u.test(path) ? '[hidden path]' : JSON.stringify(path);
      if (++blocked <= 20) console.error(label, issues.join(', '));
    }
    console.log(`Checked ${files.size} ${args.length ? 'tracked' : 'staged'} file(s). Blocked ${blocked}.`);
    console.log('Review the diff, history and rights manually. This check cannot establish permission to publish.');
    if (blocked) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

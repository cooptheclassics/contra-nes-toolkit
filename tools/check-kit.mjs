// SPDX-License-Identifier: 0BSD
// For independent reviews, invoke the trusted copy of this CLI outside the submitted tree.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { checkFile, readIndex } from './check-contribution.mjs';
import { aiGuide, kitStyle, sourceFile, manifestErrors, validReport } from './kit-standard.js';

export const fixed = {
  'AGENTS.md': '# Contributor instructions\n\nRead docs/AI_GUIDE.md and docs/KIT_STYLE.md before editing. Follow both guides for every change. Run node tools/check-kit.mjs on staged changes and wait for human approval before publishing.\n',
  'docs/AI_GUIDE.md': aiGuide,
  'docs/KIT_STYLE.md': kitStyle,
  '.gitattributes': '* text=auto eol=lf\n',
  '.gitignore': [
    '.env*','*.key','*.pem','*.sqlite*','*.log','*.zip','*.7z','*.bin','*.cue','*.rom','*.iso','*.sav','*.state*',
    'local/','Game/','game/','bios/','roms/','saves/','dumps/','private/','node_modules/','target/','build/','dist/',''
  ].join('\n'),
  '.github/workflows/kit.yml': [
    'name: Kit checks',
    'on: [pull_request, push]',
    'permissions:',
    '  contents: read',
    'jobs:',
    '  validate:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '        with:',
    '          persist-credentials: false',
    '      - uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 24',
    '      - run: node tools/check-kit.mjs --review',
    '      - run: node --test',''
  ].join('\n')
};
const normalize = text => text.replace(/\r\n/g, '\n');
for (const name of ['kit-standard.js','check-kit.mjs','check-contribution.mjs']) {
  fixed['tools/' + name] = normalize(readFileSync(new URL(name, import.meta.url), 'utf8'));
}
export const headings = {
  'README.md':['Overview','Requirements','Setup','Play','Troubleshooting'],
  'docs/RESEARCH.md':['Revision','Method','Observations','Provenance'],
  'docs/TESTING.md':['Commands','Multiplayer results','Known limits']
};

export function checkKit(files) {
  const errors = [];
  const text = path => normalize(files.get(path)?.toString('utf8') ?? '');
  for (const [path,expected] of Object.entries(fixed)) {
    if (text(path) !== expected) errors.push('Restore ' + path + ' from the official starter.');
  }
  const seen = new Set();
  for (const [path,bytes] of files) {
    const lower = path.toLowerCase();
    if (seen.has(lower)) errors.push('Remove paths that differ only in case.');
    seen.add(lower);
    if (Object.hasOwn(fixed,path)) continue;
    const issues = checkFile(path,bytes);
    if (issues.length) {
      errors.push('Blocked file (' + issues.join(', ') + '). Run the contribution checker with --all for details.');
      continue;
    }
    if (!['kit.json','LICENSE','README.md'].includes(path) && !sourceFile(path) &&
        !/^(?:docs\/(?:[\w-]+\/)*[\w-][\w.-]*\.md|(?:src|tests)\/(?:[\w-]+\/)*[\w-][\w.-]*\.(?:h|hpp|json|toml|ini|cfg|yaml|yml|xml|css|html))$/.test(path)) {
      errors.push('Unexpected path. Keep original code in src/, synthetic tests in tests/ and notes in docs/.');
    }
    if (!text(path).trim() || /\b(?:TODO|TBD|STARTER_EXAMPLE)\b/i.test(text(path))) errors.push('Complete ' + path + ' and remove starter markers.');
  }
  for (const [path,titles] of Object.entries(headings)) {
    const blocks = text(path).split(/^## /m).slice(1);
    for (const title of titles) {
      if (!blocks.some(s => s.startsWith(title + '\n') && s.slice(title.length).trim().length >= 10)) errors.push('Complete ' + path + ' → ' + title + '.');
    }
  }
  if (text('LICENSE').trim().length < 100) errors.push('Include the full license in LICENSE.');
  if (![...files.keys()].some(path => path.startsWith('tests/') && sourceFile(path))) errors.push('Add a synthetic test in tests/.');
  let manifest;
  try { manifest = JSON.parse(text('kit.json')); } catch { errors.push('Add a valid kit.json.'); }
  if (manifest !== undefined) {
    errors.push(...manifestErrors(manifest));
    if (!files.has(manifest?.entry)) errors.push('Track the entry source file.');
    if (manifest?.license === '0BSD' && !text('LICENSE').includes('with or without fee')) errors.push('Check the 0BSD license text.');
    if (manifest?.license !== '0BSD' && text('LICENSE').startsWith('Zero-Clause BSD')) errors.push('Replace the starter license to match the manifest.');
  }
  if (errors.length) throw Error([...new Set(errors)].slice(0,25).join('\n'));
  return manifest;
}

function git(args) {
  return execFileSync('git',['--no-lazy-fetch','--no-replace-objects','-c','core.fsmonitor=false',...args],
    {encoding:'utf8', stdio:'pipe', windowsHide:true, timeout:15000}).trim();
}

export function checkIndex(review = false) {
  const commit = review && git(['rev-parse','--verify','HEAD']);
  const manifest = checkKit(readIndex());
  if (!review) return manifest;
  try {
    git(['diff','--quiet','--cached','--no-ext-diff','--no-textconv',commit,'--']);
  } catch { throw Error('Commit the checked index before requesting review.'); }
  const {schema,id,repository,version,license} = manifest;
  const report = {schema,id,repository,version,license,commit};
  if (!validReport(report)) throw Error('Use a GitHub-compatible SHA-1 checkout.');
  return report;
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--review')) throw Error('Usage: node tools/check-kit.mjs [--review]');
    const result = checkIndex(args.length === 1);
    console.log(args.length ? JSON.stringify(result) : 'Kit index passed. Verify history, provenance, tests and rights manually before publishing.');
  } catch (error) {
    console.error(error.status ? 'Run inside a Git checkout with the reviewed files committed.' : error.message);
    process.exitCode = 1;
  }
}

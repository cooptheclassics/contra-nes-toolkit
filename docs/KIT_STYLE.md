# Kit Style Guide · v1

Use one Git repository per kit. Keep the starter's fixed guides, validation tools, ignore rules and CI workflow unchanged. Track UTF-8 text only. Paths use ASCII letters, digits, hyphens, dots and underscores. The checker rejects unknown files, symlinks, submodules and case collisions. Limits are 1 MiB per file, 32 MiB total and 4,096 files.

Required layout
  kit.json                 Versioned manifest, no extra fields
  README.md                Overview, Requirements, Setup, Play, Troubleshooting
  LICENSE                  Full open-source license for your work
  AGENTS.md                Entry point for AI tools
  docs/AI_GUIDE.md         Contributor rules
  docs/KIT_STYLE.md        This contract
  docs/RESEARCH.md         Revision, Method, Observations, Provenance
  docs/TESTING.md          Commands, Multiplayer results, Known limits
  src/                     Original source including the manifest entry
  tests/                   At least one synthetic test
  tools/                   check-kit.mjs, check-contribution.mjs, kit-standard.js
  .github/workflows/kit.yml
  .gitignore, .gitattributes

Keep each required document heading as a Markdown level 2 heading with a completed paragraph. Include every player count tested, session setup, dependencies, disconnect behavior and expected recovery. Mark unverified behavior clearly. For work without reverse engineering, describe the original design and how you tested it. Add extra Markdown under docs/ and source, tests or text configuration under src/ and tests/. Keep generated files outside the checkout.

Manifest v1
  schema       1
  id           Stable lowercase kebab-case slug, up to 48 characters
  name         Public kit name
  system       Original platform
  edition      Region and revision for compatibility
  mode         What players do together
  requirements Software and player-owned inputs needed
  players      Sorted unique counts from 2 to 5, where 5 means 5+
  repository   GitHub owner/repository, no URL or .git suffix
  branch       Default branch on GitHub
  version      X.Y.Z without a leading v
  license      0BSD, MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, MPL-2.0, GPL-3.0-only or GPL-3.0-or-later
  entry        Relative source path inside src/

For a game library profile, use the exact name offered on its profile page. New names follow game-platform-toolkit in lowercase with hyphens, such as super-metroid-snes-toolkit. Use the supplied name for long titles and non-Latin scripts. Link a public repository with a library PR and submit the checked commit separately for kit review. A design target never counts as a tested player count.

The starter is 0BSD. License only work you have the right to share. No game data, executables, patches containing game bytes, art, audio, BIOS, save files, secrets, disassembly, decompiled code or raw research exports, including in history and releases. Never include a download step for restricted content.

Use Node 24.10+ and current Git. Run the documented tests and stage reviewed files. Run node tools/check-kit.mjs before committing and node tools/check-kit.mjs --review after committing. Review the entire public history before pushing. Paste the report into Community → Submit for review. Maintainers repeat validation independently and review provenance, gameplay and packaging before publication. Passing checks alone grants no permission to redistribute.

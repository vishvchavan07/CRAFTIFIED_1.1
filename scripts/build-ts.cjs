'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { stripTypeScriptTypes } = require('node:module');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'assets', 'ts');
const outDir = path.join(root, 'assets', 'js');

if (!fs.existsSync(srcDir)) {
  console.log('No assets/ts directory found.');
  process.exit(0);
}

let compiled = 0;
for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.ts') || entry.name.endsWith('.d.ts')) continue;
  const srcPath = path.join(srcDir, entry.name);
  const outName = entry.name.replace(/\.ts$/, '.js');
  const outPath = path.join(outDir, outName);
  const tsSource = fs.readFileSync(srcPath, 'utf8');
  const jsOutput = stripTypeScriptTypes(tsSource, { mode: 'strip' });
  const banner = `// Compiled from assets/ts/${entry.name} — do not edit directly.\n`;
  fs.writeFileSync(outPath, banner + jsOutput, 'utf8');
  compiled++;
}

console.log(`Compiled ${compiled} TypeScript file(s) to assets/js.`);

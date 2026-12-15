'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pagesDir = path.join(root, 'backend', 'pages');
let copied = 0;
for (const file of fs.readdirSync(root)) {
  if (!file.endsWith('.html')) continue;
  const src = path.join(root, file);
  const dst = path.join(pagesDir, file);
  const content = fs.readFileSync(src);
  if (!fs.existsSync(dst) || !content.equals(fs.readFileSync(dst))) {
    fs.writeFileSync(dst, content);
    copied++;
  }
}
console.log(`Synced ${copied} HTML template(s) to backend/pages.`);

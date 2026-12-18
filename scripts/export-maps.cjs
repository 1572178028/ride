// Offline alternative to the Python/Chromium exporter. Requires the sharp package.
// NODE_PATH can point at an existing runtime package directory; no site dependency.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const targets = new Set(process.argv.slice(2));
(async () => {
  const files = (await fs.readdir(path.join(root, 'assets/maps'))).filter(n => n.endsWith('.svg'));
  for (const id of targets) {
    if (!files.includes(id + '.svg')) throw new Error('Missing SVG for map ' + id);
  }
  for (const name of files) {
    if (targets.size && !targets.has(name.slice(0, -4))) continue;
    await sharp(await fs.readFile(path.join(root, 'assets/maps', name)), { density: 144 })
      .png().toFile(path.join(root, 'assets/maps', name.replace(/\.svg$/, '.png')));
    process.stdout.write(name.replace(/\.svg$/, '.png') + '\n');
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });

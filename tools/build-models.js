// Keep the original GLBs available for older clients and modelling tools.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');

module.exports = function buildModels(root) {
  const base = path.join(root, 'public');
  const index = {};
  for (const group of ['vault', 'avatars', 'accessories', 'last-train']) {
    const folder = path.join(base, 'models', group);
    for (const file of fs.readdirSync(folder).sort()) {
      if (!file.endsWith('.glb')) continue;
      const url = '/models/' + group + '/' + file;
      const source = fs.readFileSync(path.join(folder, file));
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 20);
      const target = path.join(base, 'packed', hash, url);
      if (!fs.existsSync(target)) {
        const data = gzipSync(source);
        if (data.length >= source.length * .9) continue;
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, data);
      }
      index[url] = hash;
    }
  }
  fs.writeFileSync(path.join(base, 'avatars3d/model-index.js'), 'export default ' + JSON.stringify(index) + ';\n');
};

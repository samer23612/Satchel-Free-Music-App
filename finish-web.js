// Puts every website file in one folder. Some upload pages drop anything that sits in a subfolder.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, 'website');
const moved = new Map();
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
for (const from of walk(root)) {
  const old = path.relative(root, from).split(path.sep).join('/');
  if (!old.includes('/')) continue;
  const name = path.basename(from);
  if (fs.existsSync(path.join(root, name))) throw new Error('Two files are called ' + name);
  fs.renameSync(from, path.join(root, name));
  moved.set('/' + old, '/' + name);
}
for (const f of fs.readdirSync(root)) {
  const p = path.join(root, f);
  if (!/\.(js|html)$/.test(f) || !fs.statSync(p).isFile()) continue;
  let text = fs.readFileSync(p, 'utf8');
  for (const [a, b] of moved) text = text.replaceAll(a, b);
  fs.writeFileSync(p, text);
}
for (const e of fs.readdirSync(root, { withFileTypes: true })) if (e.isDirectory()) fs.rmSync(path.join(root, e.name), { recursive: true });
for (const f of ['metadata.json', '_worker.js']) fs.rmSync(path.join(root, f), { force: true });

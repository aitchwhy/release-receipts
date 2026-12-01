// Full offline manifest validation with the same @forge/manifest package the CLI uses.
// Usage: node scripts/validate-manifest.cjs [dir-with-manifest]
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', 'node_modules', '.pnpm');
const pkg = fs.readdirSync(root).filter((d) => d.startsWith('@forge+manifest@')).sort().pop();
const m = require(path.join(root, pkg, 'node_modules', '@forge', 'manifest'));
const dir = path.resolve(process.argv[2] || '.');
process.chdir(dir);
m.validate(false, 'manifest.yml').then((r) => {
  for (const e of r.errors || []) console.log(`${e.level} line ${e.line}: ${e.message}`);
  console.log(r.success ? 'manifest OK' : 'manifest INVALID');
  process.exit(r.success ? 0 : 1);
});

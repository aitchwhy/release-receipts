// Full offline manifest validation with the same @forge/manifest package the CLI uses.
// Usage: node scripts/validate-manifest.cjs [dir-with-manifest]
// The bundled schema (13.9.1) predates app.rovo, which Atlassian requires for rovo:mcp
// apps from Jan 5, 2027. `forge lint` checks app.rovo against the live schema, so this
// offline check validates everything else on a copy (resources resolve from the app folder) without that block.
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', 'node_modules', '.pnpm');
const pkg = fs.readdirSync(root).filter((d) => d.startsWith('@forge+manifest@')).sort().pop();
const m = require(path.join(root, pkg, 'node_modules', '@forge', 'manifest'));
const dir = path.resolve(process.argv[2] || '.');
const src = fs.readFileSync(path.join(dir, 'manifest.yml'), 'utf8');
const stripped = src.replace(/^  rovo:\n(?:    .*\n)+/m, '');
const copy = '.manifest-offline-check.yml';
process.chdir(dir);
fs.writeFileSync(copy, stripped);
m.validate(false, copy).finally(() => fs.rmSync(copy, { force: true })).then((r) => {
  for (const e of r.errors || []) console.log(`${e.level} line ${e.line}: ${e.message}`);
  console.log(r.success ? 'manifest OK' : 'manifest INVALID');
  process.exit(r.success ? 0 : 1);
});

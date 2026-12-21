/* Dependency-light source integrity check. Run: npm run check:source */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

const files = ["src", "prisma", "tests"].flatMap(walk);
files.push("vitest.config.ts");
const errors = [];
for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  for (const diagnostic of ast.parseDiagnostics) {
    const line = ast.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1;
    errors.push(`${file}:${line} ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`);
  }
  const regexp = /from\s+["'](@\/[^"']+)["']/g;
  for (const match of source.matchAll(regexp)) {
    const modulePath = path.join("src", match[1].slice(2));
    if (![".ts", ".tsx", "/index.ts", "/index.tsx"].some((ext) => fs.existsSync(modulePath + ext))) {
      errors.push(`${file}: unresolved local import ${match[1]}`);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Verified syntax and local imports in ${files.length} TypeScript / TSX files.`);
console.log("Note: source check does not replace npm run build or runtime tests.");

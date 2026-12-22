// ADR-017 module boundaries: code outside modules/<m>/ may import only modules/<m>/index.ts.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMPORT = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g;

function* tsFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* tsFiles(p);
    else if (e.name.endsWith('.ts')) yield p;
  }
}

/** Module name a path belongs to (`src/modules/<name>/…`), or null. */
const moduleOf = (src, file) => {
  const parts = relative(src, file).split(sep);
  return parts[0] === 'modules' && parts.length > 1 ? parts[1] : null;
};

export function boundaryViolations(src) {
  const out = [];
  for (const file of tsFiles(src)) {
    const from = moduleOf(src, file);
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const target = resolve(dirname(file), spec).replace(/\.ts$/, '');
      const to = moduleOf(src, target);
      if (!to || to === from) continue;
      const rest = relative(join(src, 'modules', to), target);
      if (rest !== '' && rest !== 'index') out.push(`${relative(src, file)} → ${spec}`);
    }
  }
  return out;
}

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

test('apps/api/src has no cross-module internal imports', () => {
  assert.deepEqual(boundaryViolations(SRC), []);
});

test('boundary check catches an internal import and allows the facade', () => {
  const src = mkdtempSync(join(tmpdir(), 'arch-'));
  try {
    mkdirSync(join(src, 'modules/a'), { recursive: true });
    mkdirSync(join(src, 'modules/b'), { recursive: true });
    writeFileSync(join(src, 'modules/b/index.ts'), "export * from './b.service';");
    writeFileSync(join(src, 'modules/b/b.service.ts'), 'export const b = 1;');
    writeFileSync(join(src, 'modules/a/ok.ts'), "import { b } from '../b';\nimport { x } from '../b/index';");
    writeFileSync(join(src, 'modules/a/bad.ts'), "import { b } from '../b/b.service';");
    writeFileSync(join(src, 'app.module.ts'), "import { b } from './modules/b/b.service';\nimport { c } from './modules/b';");
    assert.deepEqual(boundaryViolations(src).sort(), [
      'app.module.ts → ./modules/b/b.service',
      `modules${sep}a${sep}bad.ts → ../b/b.service`,
    ]);
  } finally {
    rmSync(src, { recursive: true, force: true });
  }
});

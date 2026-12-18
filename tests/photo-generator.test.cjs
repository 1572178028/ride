const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('photo generation updates the affected region without rewriting unrelated route gaps or files', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ride-photo-generation-'));
  try {
    for (const dir of ['scripts', 'research', 'src/data/routes', 'src/data/candidates']) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
    }
    fs.copyFileSync('scripts/build-photo-updates.cjs', path.join(root, 'scripts/build-photo-updates.cjs'));
    fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
    const record = { id: 'new-photo', routeIds: ['target-route'], kind: 'road',
      matchAssessment: { source: 20, location: 10, track: 10, visual: 20 } };
    fs.writeFileSync(path.join(root, 'research/photo-licenses.json'), JSON.stringify([record]));
    const old = [{ id: 'old-route', region: 'old', photos: [], photoTarget: 3,
      photoMissing: 3, photoGap: 'Preserve the specific gap.', notes: [] }];
    const target = [{ id: 'target-route', region: 'target', photos: [], photoTarget: 3,
      photoMissing: 3, photoGap: 'Needs photos.', notes: [] }];
    const source = value => 'export default ' + JSON.stringify(value, null, 2) + ';\n';
    const oldSource = '// Retain the existing module formatting.\n' + source(old);
    const candidateSource = '// Retain candidate formatting.\nexport default [];\n';
    fs.writeFileSync(path.join(root, 'src/data/routes/old.js'), oldSource);
    fs.writeFileSync(path.join(root, 'src/data/routes/target.js'), source(target));
    fs.writeFileSync(path.join(root, 'src/data/candidates/index.js'), candidateSource);
    fs.writeFileSync(path.join(root, 'src/data/index.js'),
      'import old from "./routes/old.js"; import target from "./routes/target.js";\n' +
      'export const ROUTES = [...old, ...target]; export { default as EXPANSION_CANDIDATES } from "./candidates/index.js";\n');
    const run = () => {
      const result = spawnSync(process.execPath, ['scripts/build-photo-updates.cjs'], { cwd: root, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
    };
    run();
    assert.equal(fs.readFileSync(path.join(root, 'src/data/routes/old.js'), 'utf8'), oldSource);
    assert.equal(fs.readFileSync(path.join(root, 'src/data/candidates/index.js'), 'utf8'), candidateSource);
    const targetSource = fs.readFileSync(path.join(root, 'src/data/routes/target.js'), 'utf8');
    const updated = JSON.parse(targetSource.slice('export default '.length, -2));
    assert.deepEqual(updated[0].photos, [record]);
    assert.equal(updated[0].photoMissing, 2);
    run();
    assert.equal(fs.readFileSync(path.join(root, 'src/data/routes/old.js'), 'utf8'), oldSource);
    assert.equal(fs.readFileSync(path.join(root, 'src/data/routes/target.js'), 'utf8'), targetSource);
    assert.equal(fs.readFileSync(path.join(root, 'src/data/candidates/index.js'), 'utf8'), candidateSource);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('photo generation persists assigned research and extension photos', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ride-photo-research-'));
  try {
    for (const dir of ['scripts', 'research', 'src/data/routes', 'src/data/candidates']) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
    }
    fs.copyFileSync('scripts/build-photo-updates.cjs', path.join(root, 'scripts/build-photo-updates.cjs'));
    fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
    const photo = { id: 'research-photo', candidateIds: ['research-id', 'extension-id'], kind: 'road',
      matchAssessment: { source: 20, location: 10, track: 10, visual: 20 } };
    const ring = { ...photo, id: 'overview', candidateIds: ['research-id'], scope: 'ring' };
    const rejected = [
      { ...ring, id: 'low', scope: 'segment', matchAssessment: { ...photo.matchAssessment, visual: 19 } },
      { ...ring, id: 'conflict', scope: 'segment', matchAssessment: { ...photo.matchAssessment, conflict: true } },
      { ...ring, id: 'unscored', scope: 'segment', matchAssessment: undefined },
      { ...ring, id: 'excluded', scope: 'segment', publicationStatus: 'excluded-test' },
    ];
    const registry = path.join(root, 'research/photo-licenses.json');
    fs.writeFileSync(registry, JSON.stringify([photo, ring, ...rejected]));
    const route = [{ id: 'route-id', region: 'region', photos: [], photoTarget: 3,
      photoMissing: 3, photoGap: 'Specific gap.', notes: [],
      researchExtensions: [{ id: 'extension-id', photos: [] }] }];
    const legacy = { id: 'old-id', photos: [{ id: 'landscape', kind: 'landscape' }] };
    const candidates = [{ id: 'research-id', photos: [], photoTarget: 3, photoMissing: 3 }, legacy];
    const source = value => 'export default ' + JSON.stringify(value, null, 2) + ';\n';
    fs.writeFileSync(path.join(root, 'src/data/routes/region.js'), source(route));
    fs.writeFileSync(path.join(root, 'src/data/candidates/index.js'), source(candidates));
    fs.writeFileSync(path.join(root, 'src/data/index.js'),
      'export { default as ROUTES } from "./routes/region.js"; export { default as EXPANSION_CANDIDATES } from "./candidates/index.js";\n');
    const run = () => {
      const result = spawnSync(process.execPath, ['scripts/build-photo-updates.cjs'], { cwd: root, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
    };
    run();
    const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8').slice('export default '.length, -2));
    const updatedRoute = read('src/data/routes/region.js')[0];
    assert.equal(updatedRoute.photoGap, 'Specific gap.');
    assert.deepEqual(updatedRoute.researchExtensions[0].photos, [photo]);
    const file = 'src/data/candidates/index.js';
    const [candidate, previous] = read(file);
    assert.deepEqual(previous, legacy);
    assert.deepEqual(candidate.photos, [photo, ring]);
    assert.equal(candidate.photoMissing, 2);
    assert.match(candidate.photoGap, /路段参考 1\/3 张，仍待补 2 张/);
    const first = fs.readFileSync(path.join(root, file), 'utf8');
    run();
    assert.equal(fs.readFileSync(path.join(root, file), 'utf8'), first);
    fs.writeFileSync(registry, JSON.stringify([ring, ...rejected]));
    run();
    assert.deepEqual(read(file)[0].photos, [ring]);
    assert.equal(read(file)[0].photoMissing, 3);
    fs.writeFileSync(registry, '[]');
    run();
    assert.deepEqual(read(file)[0].photos, []);
    assert.equal(read(file)[0].photoMissing, 3);
    assert.match(read(file)[0].photoGap, /路段参考 0\/3 张，仍待补 3 张/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

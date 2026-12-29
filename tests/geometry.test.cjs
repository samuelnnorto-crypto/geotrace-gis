const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const G = require('../src/geo.js'),
  D = require('../src/dxf.js');
const read = (f) => readFileSync(__dirname + '/../samples/alder-bend.' + f, 'utf8');
const raw = G.fromJSON(read('geojson')),
  clean = G.repaired(raw),
  cad = read('dxf');
const poly = (points) =>
  G.dataset([{ kind: 'Polygon', ps: points.map(([x, y]) => [500000 + x, 5150000 + y]) }], '32N');
const feature = (type, coordinates, properties = {}) => ({
  type: 'Feature',
  properties,
  geometry: { type, coordinates },
});
test('sample flags exactly one repeated point and one reversed ring', () => {
  assert.deepEqual(
    raw.items.flatMap((i) => i.issues),
    ['duplicate', 'clockwise'],
  );
  assert.equal(clean.items.filter((i) => i.issues.length).length, 0);
  assert.equal(raw.items[1].ps.length, 8);
  assert.equal(clean.items[1].ps.length, 7);
  assert.throws(() => D.toDXF(raw), /Resolve/);
  assert.throws(() => G.toJSON(raw), /Resolve/);
});
test('UTM shoelace, lengths and area totals agree with design', () => {
  assert.equal(clean.crs.code, 32632);
  assert.deepEqual(
    clean.items.slice(0, 4).map((i) => Math.round(i.area)),
    [13757, 20568, 14593, 14645],
  );
  assert.ok(Math.abs(clean.items[4].metres - 592.0873) < 0.001);
});
test('round trips GeoJSON with original properties and ids', () => {
  const a = JSON.parse(G.toJSON(clean));
  assert.equal(a.features[1].id, 'AB-02');
  assert.equal(a.features[0].properties.name, 'West pasture');
  const b = G.fromJSON(a);
  assert.ok(Math.abs(b.items[0].area - clean.items[0].area) < 0.01);
  assert.equal(G.toJSON(G.repaired(clean)), G.toJSON(clean));
});
test('round trips ASCII DXF at sub-millimetre tolerance', () => {
  const b = D.fromDXF(D.toDXF(clean));
  for (const [i, row] of b.items.entries()) {
    const a = clean.items[i];
    assert.equal(row.kind, a.kind);
    assert.equal(row.layer, a.layer);
    assert.equal(a.ps.length, row.ps.length);
    row.ps.forEach((pt, j) => pt.forEach((n, k) => assert.ok(Math.abs(n - a.ps[j][k]) < 0.000001)));
  }
});
test('equator and southern hemisphere', () => {
  assert.equal(G.zoneOf([9, 0]), '32N');
  const a = G.fromJSON(feature('Point', [151, -33]));
  assert.equal(a.crs.code, 32756);
  assert.equal(G.fromJSON(G.toJSON(a)).crs.code, 32756);
});
test('closing a ring leaves source untouched', () => {
  const a = poly([
    [0, 0],
    [7, 0],
    [7, 3],
    [0, 3],
  ]);
  assert.deepEqual(a.items[0].issues, ['open']);
  const b = G.repaired(a);
  assert.equal(b.items[0].area, 21);
  assert.equal(b.items[0].metres, 20);
  assert.equal(a.items[0].ps.length, 4);
});
test('bow ties, retraced edges and degenerate shapes stay blocked', () => {
  for (const pts of [
    [
      [0, 0],
      [8, 8],
      [0, 8],
      [8, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [7, 0],
      [3, 0],
      [1, 2],
      [0, 0],
    ],
    [
      [1, 1],
      [2, 2],
      [1, 1],
    ],
    [
      [0, 0],
      [0, 0],
    ],
  ]) {
    const a = G.repaired(poly(pts));
    assert.equal(a.items[0].blocked, true);
    assert.throws(() => D.toDXF(a));
  }
});
test('reject invalid latitudes, dimensions and unsupported geometries', () => {
  for (const f of [
    feature('Point', [9, 92]),
    feature('Point', [9, '2']),
    feature('Point', [9, 1, 5]),
    feature('MultiPoint', [[9, 43]]),
    feature('Polygon', [[[9, 43]], [[9, 43]]]),
    feature('LineString', [
      [5.99, 22],
      [6.01, 22],
    ]),
    feature('LineString', [
      [9, 20],
      [10, 20],
    ]),
    feature('Point', [8, 44], { layer: 'X\n0' }),
    feature('Polygon', [[]]),
  ]) {
    assert.throws(() => G.fromJSON(f));
  }
});
test('layer labels and CSV formula escaping', () => {
  const d = G.fromJSON(feature('Point', [9, 46], { name: '=SUM(1,2)', layer: 'TRACK_4' }));
  assert.ok(G.csv(d).includes("'=SUM(1,2)"));
  assert.ok(G.csv(d).includes('TRACK_4'));
});
test('LINE and explicitly confirmed metre drawings', () => {
  const line =
    '0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nPAVE\n10\n500000\n20\n5200000\n11\n500003\n21\n5200004\n0\nENDSEC\n0\nEOF\n';
  assert.throws(() => D.fromDXF(line, '32N'), /metres/);
  const a = D.fromDXF(line, '32N', true);
  assert.equal(a.items[0].metres, 5);
});
test('no silent drop of unsupported DXF content', () => {
  const s = cad.replace(/\r/g, '');
  for (const v of [
    s.replace('LWPOLYLINE', 'ARC'),
    s.replace('AcDbPolyline', 'AcDbPolyline\n42\n0.4'),
    s.replace('AcDbPolyline', 'AcDbPolyline\n38\n12'),
    s.replace('$INSUNITS\n70\n6', '$INSUNITS\n70\n1'),
    s.slice(0, -5),
  ]) {
    assert.throws(() => D.fromDXF(v, '32N', true));
  }
  assert.throws(() => D.fromDXF(s, '21S', true), /declares/);
});
test('limit the number of coordinates before projection', () => {
  assert.throws(() => G.fromJSON(feature('LineString', Array(6001).fill([9, 46]))), /6,000/);
});

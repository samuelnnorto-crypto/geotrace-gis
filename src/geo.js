/* Small-site geometry. WGS84 input, metric UTM working coordinates. */
(function (root) {
  'use strict';
  const proj = typeof module === 'object' ? require('../assets/proj4.js') : root.proj4;
  const MAX_FEATURES = 300,
    MAX_VERTICES = 6000,
    MAX_RING = 900,
    EPS = 1e-7;
  function check(ok, text) {
    if (!ok) throw new Error(text);
  }
  const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const equal = (a, b) => length(a, b) < EPS;
  function zoneOf([lon, lat]) {
    check(
      Number.isFinite(lon) &&
        lon >= -180 &&
        lon <= 180 &&
        Number.isFinite(lat) &&
        lat >= -80 &&
        lat <= 84,
      'Use WGS84 longitude, latitude within the UTM range (80°S to 84°N).',
    );
    return Math.min(60, Math.floor((lon + 180) / 6) + 1) + (lat < 0 ? 'S' : 'N');
  }
  function projection(zone) {
    const m = /^([1-9]|[1-5]\d|60)([NS])$/.exec(zone);
    check(m, 'Enter a UTM zone with a hemisphere, for example 32N.');
    const code = (m[2] === 'S' ? 32700 : 32600) + Number(m[1]);
    const converter = proj(
      'EPSG:4326',
      '+proj=utm +zone=' + m[1] + (m[2] === 'S' ? ' +south' : '') + ' +datum=WGS84 +units=m +no_defs',
    );
    return { zone, code, forward: (p) => converter.forward(p), inverse: (p) => converter.inverse(p) };
  }
  // Use vectors relative to the first point to avoid cancellation at large northings.
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  function signed(ps) {
    let total = 0;
    for (let i = 2; i < ps.length; i++) total += cross(ps[0], ps[i - 1], ps[i]);
    return total / 2;
  }
  function onSegment(a, b, p) {
    return (
      Math.abs(cross(a, b, p)) < EPS &&
      [0, 1].every((k) => p[k] >= Math.min(a[k], b[k]) - EPS && p[k] <= Math.max(a[k], b[k]) + EPS)
    );
  }
  function intersects(a, b, c, d) {
    if (onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b))
      return true;
    return cross(a, b, c) > 0 !== cross(a, b, d) > 0 && cross(c, d, a) > 0 !== cross(c, d, b) > 0;
  }
  function crossed(p) {
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i],
        b = p[(i + 1) % n],
        c = p[(i + 2) % n];
      if (onSegment(a, b, c) || onSegment(b, c, a)) return true;
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (intersects(a, b, p[j], p[(j + 1) % n])) return true;
      }
    }
    return false;
  }
  function bounds(items) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const f of items)
      for (const [x, y] of f.ps) {
        x0 = Math.min(x, x0);
        y0 = Math.min(y, y0);
        x1 = Math.max(x, x1);
        y1 = Math.max(y, y1);
      }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  }
  function analyse(item) {
    const poly = item.kind === 'Polygon',
      issues = [],
      ps = item.ps;
    const open = poly && !equal(ps[0], ps[ps.length - 1]);
    const unique = ps.filter((p, i) => !i || !equal(ps[i - 1], p));
    if (unique.length !== ps.length) issues.push('duplicate');
    if (open) issues.push('open');
    if (poly && unique.length > 1 && equal(unique[0], unique[unique.length - 1])) unique.pop();
    if (unique.length < (poly ? 3 : item.kind === 'Point' ? 1 : 2)) issues.push('short');
    if (poly && unique.length >= 3) {
      if (crossed(unique)) issues.push('cross');
      else if (Math.abs(signed(unique)) < 0.0001) issues.push('tiny');
      else if (signed(unique) < 0) issues.push('clockwise');
    }
    const blocked = issues.some((i) => ['short', 'cross', 'tiny'].includes(i));
    const fixed = unique.slice();
    if (poly && !blocked && signed(fixed) < 0)
      fixed.splice(1, fixed.length - 1, ...fixed.slice(1).reverse());
    if (poly) fixed.push(fixed[0]);
    const metres = fixed.slice(1).reduce((v, p, i) => v + length(fixed[i], p), 0);
    return {
      ...item,
      issues,
      blocked,
      fixed,
      area: poly && !blocked ? Math.abs(signed(fixed)) : null,
      metres: blocked ? null : metres,
      count: unique.length,
      box: bounds([item]),
    };
  }
  function dataset(rows, zone) {
    const crs = projection(zone);
    check(rows.length > 0 && rows.length <= MAX_FEATURES, 'Use between 1 and 300 features.');
    let count = 0;
    const items = rows.map((row, i) => {
      const { kind, ps } = row;
      check(
        ['Polygon', 'LineString', 'Point'].includes(kind),
        'Unsupported geometry at feature ' +
          (i + 1) +
          '. Use Point, LineString or a single-ring Polygon.',
      );
      check(
        Array.isArray(ps) && ps.length && (kind !== 'Point' || ps.length === 1),
        'Missing coordinates at feature ' + (i + 1) + '.',
      );
      count += ps.length;
      check(
        count <= MAX_VERTICES && (kind !== 'Polygon' || ps.length <= MAX_RING),
        'Limit the file to 6,000 coordinates and 900 per polygon.',
      );
      for (const p of ps) {
        check(
          Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
          'Only finite 2D coordinates are supported.',
        );
        check(
          p[0] >= 100000 && p[0] <= 900000 && p[1] >= 0 && p[1] <= 1e7,
          'Coordinates fall outside the UTM grid. Check the zone and metre units.',
        );
        const ll = crs.inverse(p);
        check(
          ll[1] >= -80.000001 &&
            ll[1] <= 84.000001 &&
            Math.abs(ll[0] - (6 * parseInt(zone) - 183)) <= 3.000001,
          'Use one standard six-degree UTM strip per file.',
        );
      }
      const name =
        String(row.name || 'Feature ' + (i + 1))
          .trim()
          .slice(0, 90) || 'Feature ' + (i + 1);
      const layer = String(row.layer || kind).trim();
      check(
        /^[a-z0-9_-]{1,60}$/i.test(layer),
        'Layer names must be 1–60 ASCII letters, digits, underscores or hyphens.',
      );
      return analyse({ ...row, name, layer, idx: i });
    });
    const box = bounds(items);
    check(Math.hypot(box.w, box.h) <= 30000, 'This viewer supports one site up to 30 km across.');
    return { items, crs, box };
  }
  function fromJSON(input) {
    let obj = typeof input === 'string' ? JSON.parse(input.replace(/^\uFEFF/, '')) : input;
    check(obj && !obj.crs, 'Use WGS84 GeoJSON without a legacy crs property.');
    if (obj.type === 'Feature') obj = { type: 'FeatureCollection', features: [obj] };
    check(
      obj.type === 'FeatureCollection' && Array.isArray(obj.features),
      'Choose a GeoJSON Feature or FeatureCollection.',
    );
    check(obj.features.length <= MAX_FEATURES, 'Use between 1 and 300 features.');
    let zone,
      crs,
      remaining = MAX_VERTICES;
    const rows = obj.features.map((f, i) => {
      check(
        f?.type === 'Feature' && f.geometry && !f.crs && !f.geometry.crs,
        'Expected a GeoJSON feature with geometry at row ' + (i + 1) + '.',
      );
      const { type: kind, coordinates: c } = f.geometry;
      check(Array.isArray(c), 'Coordinates missing at feature ' + (i + 1) + '.');
      check(
        kind !== 'Polygon' || c.length === 1,
        'Polygon holes are unsupported. Split the source into simple features.',
      );
      const raw = kind === 'Polygon' ? c[0] : kind === 'Point' ? [c] : c;
      check(
        Array.isArray(raw) && ['Point', 'LineString', 'Polygon'].includes(kind),
        'Use Point, LineString or single-ring Polygon features.',
      );
      remaining -= raw.length;
      check(
        remaining >= 0 && (kind !== 'Polygon' || raw.length <= MAX_RING),
        'Limit the file to 6,000 coordinates and 900 per polygon.',
      );
      const ps = raw.map((p) => {
        check(Array.isArray(p) && p.length === 2, 'Expected two coordinates, longitude then latitude.');
        const here = zoneOf(p);
        if (!zone) {
          zone = here;
          crs = projection(zone);
        }
        check(here === zone, 'Split sites at the equator or standard UTM zone boundary.');
        return crs.forward(p);
      });
      check(
        f.properties == null || (typeof f.properties === 'object' && !Array.isArray(f.properties)),
        'Expected a properties object.',
      );
      const props = { ...f.properties };
      return { ps, kind, props, id: f.id, name: props.name || f.id, layer: props.layer };
    });
    check(zone, 'No coordinates found.');
    return dataset(rows, zone);
  }
  function repaired(data) {
    return dataset(
      data.items.map((i) => (i.blocked ? i : { ...i, ps: i.fixed })),
      data.crs.zone,
    );
  }
  function exportable(data) {
    check(
      data.items.every((i) => !i.issues.length),
      'Resolve geometry checks before exporting this file.',
    );
  }
  function toJSON(data) {
    exportable(data);
    return (
      JSON.stringify(
        {
          type: 'FeatureCollection',
          features: data.items.map((i) => {
            const coords = i.ps.map((p) => data.crs.inverse(p).map((n) => Number(n.toFixed(10))));
            return {
              type: 'Feature',
              id: i.id,
              properties: { ...i.props, name: i.name, layer: i.layer },
              geometry: {
                type: i.kind,
                coordinates: i.kind === 'Point' ? coords[0] : i.kind === 'Polygon' ? [coords] : coords,
              },
            };
          }),
        },
        null,
        2,
      ) + '\n'
    );
  }
  function csv(data) {
    function cell(v) {
      let s = v == null ? '' : String(v);
      if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }
    const rows = [
      ['feature', 'layer', 'type', 'epsg', 'vertices', 'grid_area_m2', 'grid_length_m', 'checks'],
    ];
    for (const i of data.items)
      rows.push([
        i.name,
        i.layer,
        i.kind,
        data.crs.code,
        i.count,
        i.area?.toFixed(4),
        i.kind === 'Point' ? null : i.metres?.toFixed(4),
        i.issues.join(' | ') || 'ok',
      ]);
    return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  const api = {
    check,
    projection,
    zoneOf,
    bounds,
    analyse,
    dataset,
    fromJSON,
    repaired,
    toJSON,
    csv,
    exportable,
  };
  if (typeof module === 'object') module.exports = api;
  else root.Geo = api;
})(globalThis);

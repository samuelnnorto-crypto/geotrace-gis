/* Deliberately narrow ASCII DXF exchange. Never flatten curves, holes or Z data. */
(function (root) {
  'use strict';
  const geo = typeof module === 'object' ? require('./geo.js') : root.Geo;
  const { check } = geo;
  function toDXF(data) {
    geo.exportable(data);
    const pairs = [];
    let handle = 32;
    const group = (k, v) => pairs.push(String(k), String(v));
    const record = (type, subtype) => {
      group(0, type);
      group(5, (handle++).toString(16).toUpperCase());
      group(100, subtype);
    };
    const section = (name) => {
      group(0, 'SECTION');
      group(2, name);
    };
    const end = () => group(0, 'ENDSEC');
    const xy = (p) => {
      group(10, p[0].toFixed(6));
      group(20, p[1].toFixed(6));
    };
    section('HEADER');
    group(9, '$ACADVER');
    group(1, 'AC1015');
    group(9, '$INSUNITS');
    group(70, 6);
    group(9, '$HANDSEED');
    group(5, 'FFFF');
    group(9, '$EXTMIN');
    xy([data.box.x0, data.box.y0]);
    group(30, 0);
    group(9, '$EXTMAX');
    xy([data.box.x1, data.box.y1]);
    group(30, 0);
    group(999, 'GeoTrace UTM ' + data.crs.zone + ' WGS84');
    end();
    section('TABLES');
    const layers = [...new Set(['0', ...data.items.map((i) => i.layer.toUpperCase())])];
    group(0, 'TABLE');
    group(2, 'LAYER');
    group(5, '2');
    group(100, 'AcDbSymbolTable');
    group(70, layers.length);
    layers.forEach((layer, k) => {
      record('LAYER', 'AcDbSymbolTableRecord');
      group(100, 'AcDbLayerTableRecord');
      group(2, layer);
      group(70, 0);
      group(62, [7, 3, 5, 1, 6, 4][k % 6]);
      group(6, 'CONTINUOUS');
    });
    group(0, 'ENDTAB');
    end();
    section('ENTITIES');
    for (const i of data.items) {
      const point = i.kind === 'Point',
        poly = i.kind === 'Polygon';
      record(point ? 'POINT' : 'LWPOLYLINE', 'AcDbEntity');
      group(8, i.layer.toUpperCase());
      group(100, point ? 'AcDbPoint' : 'AcDbPolyline');
      if (point) {
        xy(i.ps[0]);
        group(30, 0);
      } else {
        const vertices = poly ? i.ps.slice(0, -1) : i.ps;
        group(90, vertices.length);
        group(70, poly ? 1 : 0);
        vertices.forEach(xy);
      }
    }
    end();
    group(0, 'EOF');
    return pairs.join('\r\n') + '\r\n';
  }
  function fromDXF(text, zone, confirmMeters = false) {
    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r\n?|\n/);
    check(lines.length % 2 === 0 && lines.length > 4, 'DXF must contain ASCII group-code pairs.');
    let section = '',
      entity,
      units,
      tag,
      done = false,
      inSection = false;
    const rows = [];
    function finish() {
      if (!entity) return;
      const { type, fields } = entity;
      const all = (k) => fields.filter(([n]) => n === k).map(([, v]) => v);
      const val = (k) => all(k)[0];
      const num = (v) => {
        check(v !== undefined && v !== '' && Number.isFinite(Number(v)), 'Invalid numeric DXF group.');
        return Number(v);
      };
      check(
        ['LWPOLYLINE', 'POINT', 'LINE'].includes(type),
        'Unsupported DXF entity ' + type.slice(0, 30) + '. Export only LINE, POINT and LWPOLYLINE.',
      );
      check(
        [30, 31, 38, 39, 40, 41, 42, 43, 210, 220, 67].every((k) => all(k).every((v) => num(v) === 0)) &&
          all(230).every((v) => num(v) === 1),
        'Use flat model-space entities without bulges, widths, thickness or tilted normals.',
      );
      const xs = all(10),
        ys = all(20);
      check(xs.length === ys.length && xs.length > 0, 'Missing DXF vertex coordinate.');
      const ps = xs.map((x, i) => [num(x), num(ys[i])]);
      let kind = type === 'POINT' ? 'Point' : 'LineString';
      if (type === 'LWPOLYLINE') {
        check(num(val(90)) === ps.length, 'DXF vertex count mismatch.');
        const flags = num(val(70) ?? '0');
        check([0, 1, 128, 129].includes(flags), 'Unsupported DXF polyline flag.');
        if (flags & 1) {
          kind = 'Polygon';
          if (xs[0] !== xs.at(-1) || ys[0] !== ys.at(-1)) ps.push(ps[0]);
        }
      } else {
        check(ps.length === 1, 'Unexpected DXF vertex count.');
        if (type === 'LINE') ps.push([num(val(11)), num(val(21))]);
      }
      const layer = val(8) || '0';
      rows.push({ kind, ps, layer, name: layer + ' ' + (rows.length + 1) });
      entity = null;
    }
    for (let i = 0; i < lines.length; i += 2) {
      const k = lines[i].trim(),
        v = lines[i + 1].trim();
      check(/^\d+$/.test(k), 'Invalid DXF group code.');
      const c = Number(k);
      if (c === 999) {
        const m = v.match(/^GeoTrace UTM (\d{1,2}[NS]) WGS84$/);
        if (m) tag = m[1];
        continue;
      }
      if (c === 0) {
        finish();
        check(!done, 'Unexpected data after DXF EOF.');
        if (v === 'SECTION') {
          check(!inSection, 'DXF section missing ENDSEC.');
          inSection = true;
          section = '?';
        } else if (v === 'ENDSEC') {
          inSection = false;
          section = '';
        } else if (v === 'EOF') {
          check(!inSection, 'Unclosed DXF section.');
          done = true;
        } else if (section === 'ENTITIES') entity = { type: v, fields: [] };
      } else if (section === '?') {
        check(c === 2, 'Invalid DXF section.');
        section = v;
      } else if (section === 'HEADER' && c === 9 && v === '$INSUNITS') {
        check(lines[i + 2]?.trim() === '70', 'Invalid units tag.');
        units = Number(lines[i + 3]);
      } else if (entity) entity.fields.push([c, v]);
    }
    check(done, 'Unexpected end of DXF, expected EOF.');
    check(
      units === 6 || ((units === undefined || units === 0) && confirmMeters),
      'DXF must be in metres. Confirm units for an untagged drawing.',
    );
    check(
      !tag || !zone || tag === zone,
      'This file declares zone ' + tag + '. Enter that zone to continue.',
    );
    return geo.dataset(rows, tag || zone);
  }
  const api = { toDXF, fromDXF };
  if (typeof module === 'object') module.exports = api;
  else root.Cad = api;
})(globalThis);

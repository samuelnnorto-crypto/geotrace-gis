'use strict';
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const ic = (k, cl = '') =>
  '<svg aria-hidden="true" class="' +
  cl +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
let zh = new URLSearchParams(location.search).get('lang') === 'zh';
const t = (k) => words[k]?.[+zh] ?? k;
const fmt = (v, n = 0) =>
  v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
const modal = $('panel'),
  content = modal.querySelector('.content');
const view = makeViewport($('scene'), select);
let data,
  raw,
  filename,
  selected,
  checking = false,
  terrainOn = true,
  labels = true,
  hidden = new Set(),
  timer;
const name = (i) => (!filename && zh ? sampleNames[i.idx] : i.name);
const errors = () => data.items.filter((i) => i.issues.length);
const title = (s, el) => {
  el.title = s;
  el.setAttribute('aria-label', s);
};
const pressed = (key, on) => $(key).setAttribute('aria-pressed', on ? 'true' : 'false');
function toast(s) {
  $('toast').textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').textContent = ''), 3000);
}
function load(newData, file = '') {
  filename = file;
  raw = data = newData;
  checking = false;
  selected = file ? 0 : 1;
  hidden.clear();
  terrainOn = !file;
  labels = true;
  $('items').scrollTop = 0;
  render();
  view.fit();
}
function select(idx) {
  selected = idx;
  hidden.delete(data.items[idx].layer);
  render();
}
function detail(i) {
  const card = $('detail');
  card.hidden = !i || hidden.has(i.layer);
  if (card.hidden) return;
  function stat(k, v, u = '') {
    return '<div><small>' + t(k) + '</small><strong>' + v + '</strong> <em>' + u + '</em></div>';
  }
  card.innerHTML =
    '<div class="caption"><i></i><b>' +
    esc(name(i)) +
    '</b><button id="focus" class="icon" aria-label="' +
    t('focus') +
    '" title="' +
    t('focus') +
    '">' +
    ic('fit') +
    '</button></div><div class="stats">' +
    (i.kind === 'Point'
      ? stat('east', fmt(i.ps[0][0], 2), 'm') + stat('north', fmt(i.ps[0][1], 2), 'm')
      : (i.kind === 'Polygon' ? stat('area', fmt(i.area, 1), 'm²') : '') +
        stat(i.kind === 'Polygon' ? 'perimeter' : 'length', fmt(i.metres, 1), 'm') +
        stat('vertices', i.count)) +
    '</div>';
  $('focus').onclick = () => view.fit(i);
}
function list() {
  const groups = new Map(),
    out = [];
  for (const i of data.items) {
    if (!groups.has(i.layer)) groups.set(i.layer, []);
    groups.get(i.layer).push(i);
  }
  for (const [layer, rows] of groups) {
    const off = hidden.has(layer);
    const caption = filename ? layer : t(layer.toLowerCase());
    out.push(
      '<div class="group"><span>' +
        esc(caption) +
        '</span><b>' +
        rows.length +
        '</b><button data-layer="' +
        esc(layer) +
        '" aria-label="' +
        t('layer') +
        ' ' +
        esc(caption) +
        '" aria-pressed="' +
        !off +
        '">' +
        ic(off ? 'hidden' : 'eye') +
        '</button></div>',
    );
    for (const i of rows) {
      const num = i.blocked
        ? '—'
        : i.kind === 'Polygon'
          ? fmt(i.area) + ' m²'
          : i.kind === 'Point'
            ? ''
            : fmt(i.metres, 1) + ' m';
      out.push(
        '<button class="row' +
          (off ? ' off' : '') +
          '" data-id="' +
          i.idx +
          '" aria-pressed="' +
          (selected === i.idx && !off) +
          '">' +
          ic(i.kind) +
          '<span>' +
          esc(name(i)) +
          '</span>' +
          (i.issues.length ? ic('warning', 'alert') : '') +
          '<small>' +
          num +
          '</small></button>',
      );
    }
  }
  return out.join('');
}
function render() {
  const flagged = errors(),
    n = flagged.reduce((v, i) => v + i.issues.length, 0);
  const area = data.items.reduce((v, i) => v + (i.area ?? 0), 0);
  $('origin').textContent = filename ? filename.split('.').pop().toUpperCase() : t('sample');
  $('project').textContent = filename || t('synthetic');
  $('summary').textContent =
    data.items.length +
    ' ' +
    t('featuresCount') +
    (area ? '  ·  ' + (area >= 1e4 ? fmt(area / 1e4, 2) + ' ha' : fmt(area, 2) + ' m²') : '') +
    '  ·  UTM ' +
    data.crs.zone;
  $('epsg').textContent = 'EPSG:' + data.crs.code;
  $('issueCount').textContent = n || '';
  pressed('review', checking);
  pressed('browse', !checking);
  pressed('base', terrainOn);
  pressed('grid', !terrainOn);
  pressed('labels', labels);
  $('base').hidden = !!filename;
  $('grid').disabled = !!filename;
  $('items').innerHTML =
    checking && flagged.length
      ? flagged
          .map(
            (i) =>
              '<button data-id="' +
              i.idx +
              '" class="checkRow"><b>' +
              esc(name(i)) +
              '</b>' +
              i.issues
                .map(
                  (k) =>
                    '<strong>' +
                    t(k) +
                    '</strong><p>' +
                    t(words[k + 'Info'] ? k + 'Info' : 'manual') +
                    '</p>',
                )
                .join('') +
              '</button>',
          )
          .join('')
      : list();
  const canRepair = flagged.some((i) => !i.blocked);
  const action = (id, txt, icon) => '<button id="' + id + '">' + t(txt) + ic(icon) + '</button>';
  $('action').innerHTML =
    '<div class="statusBox' +
    (n ? '' : ' good') +
    '"><h3>' +
    ic(n ? 'warning' : 'check') +
    t(n ? 'notice' : 'ok') +
    '</h3><p>' +
    t(n ? (canRepair ? 'next' : 'blocked') : 'ready') +
    '</p>' +
    (n && !checking
      ? action('see', 'see', 'arrow')
      : n && canRepair
        ? action('fix', 'fix', 'check')
        : '') +
    (raw !== data ? action('undo', 'undo', 'reset') : '') +
    '</div>';
  if ($('see')) $('see').onclick = () => $('review').click();
  if ($('fix'))
    $('fix').onclick = () => {
      data = Geo.repaired(data);
      checking = !!errors().length;
      render();
      toast(t('repaired'));
    };
  if ($('undo'))
    $('undo').onclick = () => {
      data = raw;
      checking = false;
      render();
      toast(t('back'));
    };
  detail(data.items[selected]);
  view.update({ data, selected, terrainOn, labels, hidden, sample: !filename, name });
}
function localize() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  $('lang').textContent = zh ? 'EN' : '中文';
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i);
  for (const el of document.querySelectorAll('[data-title]')) title(t(el.dataset.title), el);
  title(t('import'), $('import'));
  title(t('export'), $('export'));
}
function show(heading, html) {
  modal.querySelector('h2').textContent = t(heading);
  content.innerHTML = html;
  modal.showModal();
}
const samples = () =>
  '<p>' +
  t('samples') +
  '　<a href="samples/alder-bend.geojson" download>GeoJSON</a> / <a href="samples/alder-bend.dxf" download>DXF</a></p>';
function showImport() {
  show(
    'import',
    '<p>' +
      t('local') +
      '</p><label class="file">' +
      t('choose') +
      '<input type="file" id="file" accept=".geojson,.json,.dxf"></label>' +
      '<label id="zoneLabel" hidden>' +
      t('zone') +
      '<input id="zone" maxlength="3" placeholder="32N"></label>' +
      '<label id="unitLabel" class="check" hidden><input type="checkbox" id="units">' +
      t('metres') +
      '</label>' +
      '<p>' +
      t('types') +
      '</p>' +
      samples() +
      '<p role="alert" class="error" id="error"></p><button id="open" class="solid">' +
      t('load') +
      '</button>',
  );
  $('file').onchange = async () => {
    const f = $('file').files[0],
      dxf = /\.dxf$/i.test(f?.name);
    $('zoneLabel').hidden = $('unitLabel').hidden = !dxf;
    $('zone').value = '';
    $('units').checked = false;
    $('error').textContent = '';
    if (dxf) {
      const m = (await f.slice(0, 3200).text()).match(/GeoTrace UTM (\d{1,2}[NS]) WGS84/);
      if (m && $('zone') && $('file').files[0] === f) $('zone').value = m[1];
    }
  };
  $('open').onclick = async () => {
    try {
      const f = $('file').files[0];
      Geo.check(f, t('none'));
      Geo.check(f.size <= 2000000, t('tooBig'));
      Geo.check(/\.(dxf|geojson|json)$/i.test(f.name), t('wrong'));
      const dxf = /\.dxf$/i.test(f.name),
        zone = $('zone').value.trim().toUpperCase();
      if (dxf) {
        Geo.check($('units').checked, t('metres'));
        Geo.projection(zone);
      }
      const text = await f.text();
      if (!modal.open || !$('file') || $('file').files[0] !== f) return;
      const next = dxf ? Cad.fromDXF(text, zone, true) : Geo.fromJSON(text);
      load(next, f.name);
      modal.close();
    } catch (e) {
      if ($('error')) $('error').textContent = t('problem') + e.message;
    }
  };
}
function save(ext, body) {
  const el = document.createElement('a');
  const url = URL.createObjectURL(new Blob([body], { type: 'application/octet-stream' }));
  el.href = url;
  el.download = 'geotrace-' + data.crs.zone + '.' + ext;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
function showExport() {
  const blocked = !!errors().length;
  const choice = (ext, label, desc) =>
    '<button class="choice" id="save-' +
    ext +
    '" ' +
    (blocked && ext !== 'csv' ? 'disabled' : '') +
    '><span>' +
    label +
    '<small>' +
    desc +
    '</small></span>' +
    ic('down') +
    '</button>';
  show(
    'closeAll',
    '<p>' +
      t(blocked ? 'reviewFirst' : 'all') +
      '</p>' +
      choice('geojson', 'GeoJSON', t('geoInfo')) +
      choice('dxf', 'DXF · UTM ' + data.crs.zone, t('cadInfo')) +
      choice('csv', t('report'), t('reportInfo')),
  );
  $('save-geojson').onclick = () => save('geojson', Geo.toJSON(data));
  $('save-dxf').onclick = () => save('dxf', Cad.toDXF(data));
  $('save-csv').onclick = () => save('csv', '\uFEFF' + Geo.csv(data));
}
for (const el of document.querySelectorAll('[data-icon]'))
  el.insertAdjacentHTML('afterbegin', ic(el.dataset.icon));
$('items').onclick = (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  const { layer, id } = el.dataset;
  if (layer) {
    hidden.has(layer) ? hidden.delete(layer) : hidden.add(layer);
    render();
    document.querySelector('[data-layer="' + layer + '"]')?.focus({ preventScroll: true });
  } else if (id != null) {
    select(+id);
    if (checking) view.fit(data.items[+id]);
    if (innerWidth <= 800) $('scene').scrollIntoView({ block: 'nearest' });
    else document.querySelector('[data-id="' + id + '"]')?.focus({ preventScroll: true });
  }
};
$('lang').onclick = () => {
  zh = !zh;
  localize();
  render();
};
$('review').onclick = () => {
  checking = true;
  render();
  $('items').scrollTop = 0;
};
$('browse').onclick = () => {
  checking = false;
  render();
};
$('reset').onclick = () => load(Geo.fromJSON(AlderBend));
$('base').onclick = () => {
  terrainOn = true;
  render();
};
$('grid').onclick = () => {
  terrainOn = false;
  render();
};
$('fit').onclick = () => view.fit();
$('plus').onclick = () => view.zoom(1.5);
$('minus').onclick = () => view.zoom(1 / 1.5);
$('labels').onclick = () => {
  labels = !labels;
  render();
};
$('export').onclick = showExport;
$('import').onclick = showImport;
$('guide').onclick = () =>
  show(
    'help',
    ['demo', 'instructions', 'help2', 'help3'].map((k) => '<p>' + t(k) + '</p>').join('') +
      samples() +
      '<a href="' +
      $('source').href +
      '" target="_blank" rel="noopener">' +
      t('source') +
      '</a>',
  );
$('close').onclick = () => modal.close();
localize();
load(Geo.fromJSON(AlderBend));
document.fonts.ready.then(() => view.draw());

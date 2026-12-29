/* Canvas easting/northing viewport. The same affine transform drives hit testing. */
window.makeViewport = function (canvas, onSelect) {
  const c = canvas.getContext('2d'),
    terrain = paintValley();
  const $ = (s) => document.getElementById(s);
  let w,
    h,
    s = 1,
    cx = 0,
    cy = 0,
    initial = 1,
    state,
    drag,
    paths = [],
    dirty = 0;
  const screen = ([x, y]) => [w / 2 + (x - cx) * s, h / 2 - (y - cy) * s];
  const world = (x, y) => [cx + (x - w / 2) / s, cy - (y - h / 2) / s];
  const compact = () => w < 590;
  function fit(item) {
    const b = item?.box || state.data.box;
    const freeH = Math.max(110, h - (compact() ? 166 : 197)),
      freeW = w - (compact() ? 65 : 125);
    const k = Math.min(freeH / Math.max(1, b.h), freeW / Math.max(1, b.w)) * (compact() ? 0.92 : 0.81);
    if (!item) initial = Math.min(k, 65);
    s = item ? Math.min(initial * 18, k) : initial;
    cx = b.x + (compact() ? 11 : 7) / s;
    cy = b.y - (compact() ? 24 : 32) / s;
    draw();
  }
  function zoom(f, x = w / 2, y = h / 2) {
    const [a, b] = world(x, y);
    s = Math.max(initial * 0.28, Math.min(initial * 48, s * f));
    const [ax, ay] = world(x, y);
    cx += a - ax;
    cy += b - ay;
    draw();
  }
  function draw() {
    if (!dirty) dirty = requestAnimationFrame(render);
  }
  function label(text, x, y, bg, fg, stroke = false) {
    c.font = 'bold ' + (compact() ? 10 : 12) + 'px Manrope, sans-serif';
    const len = c.measureText(text).width + 17,
      hei = compact() ? 21 : 26;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.roundRect(-len / 2, -hei / 2, len, hei, 6);
    c.fillStyle = bg;
    c.shadowColor = '#15382e25';
    c.shadowBlur = 5;
    c.shadowOffsetY = 2;
    c.fill();
    c.shadowColor = 'transparent';
    if (stroke) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.25;
      c.stroke();
    }
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, 0);
    c.restore();
  }
  function render() {
    dirty = 0;
    if (!state || !w || !h) return;
    const { data, terrainOn, labels, sample, hidden, selected, name } = state;
    const dpr = canvas.width / w;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = terrainOn ? '#e6ebda' : '#f1f5f3';
    c.fillRect(0, 0, w, h);
    if (terrainOn && sample) {
      const [x, y] = screen([499400, 5150480]);
      c.drawImage(terrain, x, y, 1200 * s, 960 * s);
    }
    const nice = (v) => {
      const u = 10 ** Math.floor(Math.log10(v));
      return [5, 2, 1].find((n) => v >= u * n) * u;
    };
    const step = nice((compact() ? 92 : 134) / s),
      px = step * s;
    c.lineWidth = 1;
    c.strokeStyle = terrainOn ? '#475d3920' : '#819c932b';
    const [l, t] = world(0, 0);
    const x0 = Math.ceil(l / step) * step,
      y0 = Math.floor(t / step) * step;
    c.beginPath();
    for (let x = 0; x <= w / px + 1; x++) {
      const X = screen([x0 + x * step, cy])[0];
      c.moveTo(X, 0);
      c.lineTo(X, h);
    }
    for (let y = 0; y <= h / px + 1; y++) {
      const Y = screen([cx, y0 - y * step])[1];
      c.moveTo(0, Y);
      c.lineTo(w, Y);
    }
    c.stroke();
    const scale = nice((compact() ? 86 : 145) / s);
    $('scale').style.width = scale * s + 'px';
    $('scale').innerHTML =
      '<span>' +
      (scale >= 1000 ? scale / 1000 + ' km' : Number(scale.toPrecision(4)) + ' m') +
      '</span>';
    paths = [];
    const visible = data.items
      .filter((i) => !hidden.has(i.layer))
      .sort((a, b) => (a.idx === selected ? 1 : 0) - (b.idx === selected ? 1 : 0));
    const placed = [];
    for (const i of visible) {
      const active = i.idx === selected,
        point = i.kind === 'Point',
        poly = i.kind === 'Polygon';
      const color = i.blocked
        ? '#b02252'
        : active
          ? '#d74d13'
          : poly
            ? '#166951'
            : point
              ? '#243e47'
              : '#386090';
      const path = new Path2D();
      const pts = i.ps.map(screen);
      const [x, y] = pts[0];
      if (point) {
        path.arc(x, y, active ? 7 : 5, 0, Math.PI * 2);
      } else {
        path.moveTo(x, y);
        pts.slice(1).forEach((p) => path.lineTo(...p));
        if (poly) path.closePath();
      }
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.setLineDash([]);
      if (poly) {
        c.fillStyle = i.blocked ? '#da306040' : active ? '#ff9d4e60' : '#63ab734d';
        c.fill(path);
        c.save();
        c.clip(path);
        if (active) {
          c.strokeStyle = '#d95a1f55';
          c.lineWidth = 1;
          const [bx, by] = screen([i.box.x0, i.box.y1]);
          const x1 = bx + i.box.w * s,
            y1 = by + i.box.h * s;
          const xMin = Math.max(0, bx),
            yMin = Math.max(0, by),
            yMax = Math.min(h, y1),
            xMax = Math.min(w, x1);
          for (let j = xMin - (yMax - yMin); j < xMax; j += 9) {
            c.beginPath();
            c.moveTo(j, yMax);
            c.lineTo(j + yMax - yMin, yMin);
            c.stroke();
          }
        }
        c.restore();
      }
      c.strokeStyle = '#fffefa';
      c.lineWidth = active ? 5 : 4;
      c.stroke(path);
      if (!poly && !point) c.setLineDash([7, 5]);
      c.strokeStyle = color;
      c.lineWidth = active ? 2.8 : 2;
      c.stroke(path);
      c.setLineDash([]);
      if (point) {
        c.fillStyle = color;
        c.fill(path);
        c.fillStyle = '#fff';
        c.fillRect(x - 1.65, y - 1.65, 3.3, 3.3);
      }
      if (active && !point && pts.length < 240)
        for (const [u, v] of pts) {
          c.fillStyle = '#fffefa';
          c.beginPath();
          c.arc(u, v, compact() ? 3.1 : 4.1, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = color;
          c.lineWidth = 1.9;
          c.stroke();
        }
      paths.push({ path, i, poly, point });
      if (!labels || (!poly && !point && !active)) continue;
      if (!active && point && compact()) continue;
      const text =
        compact() && sample ? 'AB-' + String(i.idx + 1).padStart(2, '0') : name(i).slice(0, 25);
      let [tx, ty] = screen([i.box.x, i.box.y]);
      if (point) ty -= 23;
      if (!poly && !point) ty = pts[Math.floor(pts.length / 2)][1] - 20;
      placed.push({ tx, ty, text, active, point, color });
    }
    const boxes = [];
    for (const { tx, ty, text, active, point, color } of placed.reverse()) {
      c.font = 'bold ' + (compact() ? 10 : 12) + 'px Manrope, sans-serif';
      const span = c.measureText(text).width / 2 + 12;
      if (boxes.some((b) => Math.abs(b.y - ty) < 29 && Math.abs(b.x - tx) < b.span + span)) continue;
      if (boxes.length > 38) break;
      label(
        text,
        tx,
        ty,
        active ? '#193f36' : point ? '#ffffffd9' : '#fffffff0',
        active ? 'white' : color,
        active,
      );
      boxes.push({ x: tx, y: ty, span });
    }
    coords(cx, cy);
  }
  function coords(x, y) {
    $('coords').textContent = 'E ' + x.toFixed(1) + '   N ' + y.toFixed(1);
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    fit();
  }
  function hit(x, y) {
    c.save();
    c.resetTransform();
    c.lineWidth = 14;
    const o = [...paths]
      .reverse()
      .find(
        ({ path, poly, point }) =>
          ((poly || point) && c.isPointInPath(path, x, y)) || c.isPointInStroke(path, x, y),
      );
    c.restore();
    return o?.i;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.offsetX, y: e.offsetY, cx, cy };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    if (drag) {
      cx = drag.cx - (e.offsetX - drag.x) / s;
      cy = drag.cy + (e.offsetY - drag.y) / s;
      draw();
    } else {
      coords(...world(e.offsetX, e.offsetY));
      canvas.style.cursor = hit(e.offsetX, e.offsetY) ? 'pointer' : 'grab';
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || !e.isPrimary) return;
    if (Math.hypot(e.offsetX - drag.x, e.offsetY - drag.y) < 5) {
      const i = hit(e.offsetX, e.offsetY);
      if (i) onSelect(i.idx);
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.offsetX, e.offsetY);
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', '+', '=', '-', 'Home'].includes(e.key))
      return;
    e.preventDefault();
    if (['+', '='].includes(e.key)) zoom(1.5);
    else if (e.key === '-') zoom(1 / 1.5);
    else if (e.key === 'Home') fit();
    else {
      cx += ((e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0) * 50) / s;
      cy += ((e.key === 'ArrowDown' ? -1 : e.key === 'ArrowUp' ? 1 : 0) * 50) / s;
      draw();
    }
  });
  return {
    fit,
    zoom,
    draw,
    update(value) {
      const first = !state;
      state = value;
      if (first) {
        resize();
        new ResizeObserver(resize).observe(canvas);
      } else draw();
    },
  };
};

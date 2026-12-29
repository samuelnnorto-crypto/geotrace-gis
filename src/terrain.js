// The valley is an illustration for the included sample only. It has no base-map dependency.
window.paintValley = function () {
  const image = document.createElement('canvas');
  image.width = 3000;
  image.height = 2400;
  const c = image.getContext('2d');
  c.scale(2.5, -2.5);
  c.translate(600, -480);
  let seed = 1523;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function line(d, fill, stroke, w = 1) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
    return p;
  }
  c.fillStyle = '#ebefdd';
  c.fillRect(-610, -490, 1220, 980);
  const hills = [
    'M-610 -490L-610 490H130C135 377 -17 354 -68 282S-259 239 -334 151S-391 -81 -468 -122S-475 -372 -610 -490Z',
    'M190 490H610V-490H425C460 -311 394 -220 430 -176S318 -7 357 84S222 293 190 490Z',
    'M-613 -490H325C276 -371 41 -419 -49 -335S-285 -371 -367 -251L-613 -185Z',
  ];
  for (const d of hills) {
    const h = line(d, '#cee0c5', '#bfd5b0');
    c.save();
    c.clip(h);
    for (let i = 0; i < 1050; i++) {
      const x = random() * 1200 - 600,
        y = random() * 960 - 480;
      c.beginPath();
      c.arc(x, y, 5 + random() * 22, 0, 2 * Math.PI);
      c.fillStyle = random() > 0.4 ? '#97bc9e26' : '#dfebd154';
      c.fill();
    }
    for (let i = 0; i < 5200; i++) {
      const x = random() * 1200 - 600,
        y = random() * 960 - 480;
      c.fillStyle = '#6393744d';
      c.fillRect(x, y, 1.2, 1.2);
    }
    c.restore();
  }
  const fields = [
    ['M-122 159L-45 261L118 213L37 129L-48 92Z', '#dee6bf'],
    ['M-228 47L-158 -23L-245 -49L-266 -2Z', '#dce1bd'],
    ['M124 213L172 280L290 226L244 118L207 134Z', '#d8e3bf'],
    ['M220 93L247 123L316 95L292 32L213 43Z', '#ebdfb5'],
    ['M222 31L288 23L302 -72L251 -102L145 -56L126 -2Z', '#dfdfb6'],
    ['M6 -89L116 -70L152 -161L40 -184L-15 -165Z', '#e3dfb6'],
    ['M134 -78L225 -113L237 -177L162 -163Z', '#ccdebb'],
    ['M284 -240L422 -205L370 -99L300 -119Z', '#e0e8c5'],
    ['M-241 267L-130 224L-85 312L-177 339Z', '#e9e4c4'],
    ['M-367 -74L-323 -138L-423 -178L-462 -90Z', '#eadfbc'],
    ['M-215 -151L-229 -111L-183 -86L-146 -162Z', '#e8e4bb'],
    ['M-39 -311L131 -292L101 -399L-14 -365Z', '#dfdeb9'],
  ];
  fields.forEach(([d, color], i) => {
    const p = line(d, color, '#a7aa7538', 1.4);
    c.save();
    c.clip(p);
    c.rotate(i % 2 ? 0.37 : -0.84);
    for (let x = -630; x < 630; x += 6) {
      c.fillStyle = '#adad7060';
      c.fillRect(x, -700, 0.65, 1400);
    }
    c.restore();
  });
  // Curvilinear relief strokes. These are decorative, not surveyed contours.
  for (const [x, y, dx, dy] of [
    [-515, 342, 1.1, 0.72],
    [505, 290, 1, 1.15],
    [58, -559, 1.65, 0.76],
  ]) {
    for (let n = 0; n < 27; n++) {
      const r = 16 + n * 13;
      let d = '';
      for (let t = 0; t <= 160; t++) {
        const a = (t * Math.PI) / 80,
          k = r * (1 + 0.065 * Math.sin(5 * a + 0.004 * r) + 0.023 * Math.sin(11 * a + 0.01 * r));
        d += (t ? 'L' : 'M') + (x + dx * k * Math.cos(a)) + ' ' + (y + dy * k * Math.sin(a));
      }
      line(d + 'Z', null, n % 5 ? '#77875740' : '#77875760', n % 5 ? 0.53 : 0.8);
    }
  }
  const river =
    'M-410 485C-353 278 -369 254 -279 215S-330 28 -285 -11S-288 -175 -136 -213S33 -235 141 -199S329 -368 442 -294S548 -105 640 -133';
  c.lineJoin = c.lineCap = 'round';
  for (const [w, s] of [
    [61, '#9abc9245'],
    [46, '#c3cfa6'],
    [38, '#f0eee0'],
    [32, '#7fbabb'],
    [29, '#98cfd0'],
    [14, '#89c7cd'],
  ])
    line(river, null, s, w);
  c.setLineDash([14, 6, 2, 12]);
  line(river, null, '#cce7e5', 0.83);
  c.setLineDash([]);
  const roads = [
    'M-640 -250Q-389 -170 -251 -92L-178 -46L-75 -4L-8 -65L90 -50L123 31L166 -4L261 5Q356 9 378 114T621 240',
    'M-32 -493L-7 -236L-23 -165L-8 -65',
    'M-176 -45L-219 64Q-207 105 -120 139L-34 272L21 500',
    'M168 -5Q242 -105 230 -159L290 -308L258 -488',
    'M-121 138Q-12 181 127 215L211 319L175 491',
  ];
  roads.forEach((d, i) => {
    line(d, null, '#b9b69c', i === 0 ? 10 : 5.2);
    line(d, null, '#fffef5', i === 0 ? 8 : 4);
  });
  function house(x, y, w, h, a) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = '#93887745';
    c.fillRect(2, -2, w, h);
    c.fillStyle = '#faf8e9';
    c.fillRect(-1, -1, w + 2, h + 2);
    c.fillStyle = '#c9b99d';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#aea388';
    c.fillRect(0, 0, w, h / 2);
    c.restore();
  }
  for (const [x, y, a] of [
    [-233, 78, 0.52],
    [260, 25, -0.18],
    [115, -55, 0.23],
    [306, 55, 0.27],
    [284, 41, 0.27],
    [-47, -183, -0.12],
    [-336, -73, 0.48],
    [-364, -88, 0.48],
    [-392, -102, 0.48],
    [318, -54, 0.19],
    [-60, 277, 0.3],
  ]) {
    house(x, y, 16, 10, a);
    house(x + 9, y + 20, 9, 8, a);
  }
  for (const [x, y, r] of [
    [-218, 132, 29],
    [-198, -137, 24],
    [291, -49, 27],
    [79, 190, 34],
    [-70, -188, 20],
    [14, 158, 18],
    [177, -81, 19],
    [355, -120, 36],
    [-358, 167, 30],
    [-344, -12, 26],
    [-152, 183, 29],
    [39, -196, 21],
    [148, 222, 18],
  ]) {
    for (let i = 0; i < 28; i++) {
      const a = random() * 6.28,
        d = Math.sqrt(random()) * r;
      const X = x + Math.cos(a) * d,
        Y = y + Math.sin(a) * d;
      c.beginPath();
      c.arc(X, Y, 2.7 + random() * 3.8, 0, 2 * Math.PI);
      c.fillStyle = ['#90b184', '#97b284', '#aec599', '#84a982'][i % 4];
      c.fill();
      c.strokeStyle = '#fbffed96';
      c.lineWidth = 0.65;
      c.stroke();
    }
  }
  c.save();
  c.scale(1, -1);
  c.font = 'italic 12px Georgia';
  c.textAlign = 'center';
  c.fillStyle = '#277285';
  c.translate(66, 225);
  c.rotate(-0.27);
  c.fillText('A l d e r   R i v e r', 0, 0);
  c.restore();
  c.save();
  c.scale(1, -1);
  c.font = 'bold 9px serif';
  c.fillStyle = '#587955';
  c.fillText('H I G H   W O O D', -352, -209);
  c.fillText('P I N E   R I D G E', 225, -276);
  c.restore();
  for (let i = 0; i < 87000; i++) {
    c.fillStyle = i % 2 ? '#6a725413' : '#ffffff42';
    c.fillRect(random() * 1200 - 600, random() * 960 - 480, 0.68, 0.68);
  }
  return image;
};

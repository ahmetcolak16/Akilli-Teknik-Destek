/* Giriş ekranının sahnesi: birbirine hatlarla bağlı cihazlar ve kopmuş bir hat.
   Her şey izometrik koordinatlarla (x sağ-aşağı, y sol-aşağı, z yukarı) çizilir; hazır görsel kullanılmaz. */
const ink = '#15171a';
const point = (x, y, z = 0) => [(x - y)*.866, (x + y)*.5 - z];
const f = n => +n.toFixed(1);
const list = corners => corners.map(c => point(...c).map(f).join()).join(' ');
const poly = (corners, fill, extra = '') => `<polygon points="${list(corners)}" fill="${fill}" ${extra}/>`;
// Yüzlere düz çizim: içerik, yüzün sol üst köşesinden başlayan u (sağ) ve v (aşağı) ekseninde yazılır.
const on = (matrix, [x, y], body) => `<g transform="matrix(${matrix},${f(x)},${f(y)})" stroke="none">${body}</g>`;
const front = (x, y, z, body) => on('.866,.5,0,1', point(x, y, z), body);
const side = (x, y, z, body) => on('.866,-.5,0,1', point(x, y, z), body);
const flat = (x, y, z, body) => on('.866,.5,-.866,.5', point(x, y, z), body);
const rect = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;

const white = {top: '#fff', front: '#f1f2ef', side: '#cfd3cd'};
const dark = {top: '#3d4349', front: '#24282c', side: '#15171a'};
function box(x, y, z, w, d, h, c = white) {
  const X = x + w, Y = y + d, Z = z + h;
  return poly([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], c.front) + poly([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], c.side)
    + poly([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], c.top);
}
const shadow = (x, y, w, d, reach = 26) => `<polygon class="shade" points="${list([[x, y + d], [x + w, y + d], [x + w + reach, y + d - reach], [x + w + reach, y - reach], [x + reach, y - reach], [x, y]])}"/>`;
const object = (name, body) => `<g class="object ${name}">${body}</g>`;

// Zemindeki hat: köşeleri yumuşatılmış yol.
function route(points) {
  const p = points.map(([x, y]) => point(x, y));
  let d = `M${p[0].map(f)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const cut = (from, r) => { const l = Math.hypot(from[0] - b[0], from[1] - b[1]), t = Math.min(r, l/2)/l; return [b[0] + (from[0] - b[0])*t, b[1] + (from[1] - b[1])*t].map(f); };
    d += `L${cut(a, 22)}Q${b.map(f)} ${cut(c, 22)}`;
  }
  return d + `L${p.at(-1).map(f)}`;
}
const cable = (points, name, pulse = '') => { const d = route(points);
  return `<g class="cable ${name}"><path class="casing" d="${d}"/><path class="core" d="${d}"/>${pulse && `<path class="pulse" style="${pulse}" d="${d}"/>`}</g>`; };
const stop = (x, y, name = '') => { const [cx, cy] = point(x, y).map(f); return `<ellipse class="stop ${name}" cx="${cx}" cy="${cy}" rx="17" ry="9.800"/>`; };
const paint = (x, y, text, size = 24, anchor = 'start') => flat(x, y, 0, `<text class="paint" text-anchor="${anchor}" font-size="${size}">${text}</text>`);

const rack = () => object('rack', shadow(96, 26, 124, 118, 60) + box(96, 26, 0, 124, 118, 216)
  + front(96, 144, 216, rect(10, 12, 104, 192, ink, 5) + [0, 1, 2, 3, 4].map(i => rect(16, 19 + i*36, 92, 30, i === 2 ? '#ffc91a' : '#f1f2ef', 3)
    + `<circle class="led l${i}" cx="28" cy="${34 + i*36}" r="4"/>` + [0, 1, 2, 3].map(k => rect(44 + k*15, 27 + i*36, 9, 14, i === 2 ? ink : '#b4bab4', 2)).join('')).join(''))
  + side(220, 144, 216, [0, 1, 2, 3, 4, 5, 6].map(i => rect(24, 30 + i*10, 70, 4, '#8d948d', 2)).join('')));

const hub = () => object('hub', shadow(330, 320, 180, 110, 22) + box(330, 320, 0, 180, 110, 44, dark)
  + front(330, 430, 44, [0, 1, 2, 3, 4, 5].map(i => rect(14 + i*26, 12, 19, 17, '#f1f2ef', 2) + rect(19 + i*26, 20, 9, 9, ink) + `<circle class="led l${i}" cx="${23 + i*26}" cy="36" r="2.500"/>`).join(''))
  + flat(330, 320, 44, rect(18, 18, 74, 74, '#ffc91a', 12) + `<g fill="none" stroke="${ink}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"><path d="M38 37h21l10 10v27M69 55H47l-9 8v3l8 8h14"/></g><circle cx="69" cy="74" r="8" fill="#fff" stroke="${ink}" stroke-width="5"/>` + rect(108, 30, 50, 6, '#6b7278', 3) + rect(108, 46, 50, 6, '#6b7278', 3) + rect(108, 62, 32, 6, '#6b7278', 3)));

const desk = () => object('desk', shadow(330, 10, 240, 130, 30)
  + box(332, 122, 0, 12, 12, 78) + box(554, 12, 0, 12, 12, 78) + box(554, 122, 0, 12, 12, 78) + box(326, 6, 78, 246, 134, 10)
  + box(410, 46, 88, 60, 34, 5, dark) + box(434, 56, 93, 12, 8, 24, dark) + box(360, 52, 112, 160, 12, 104)
  + front(360, 64, 216, rect(8, 8, 144, 84, ink, 4) + rect(16, 16, 40, 5, '#ffc91a', 2) + rect(16, 27, 26, 4, '#6b7278', 2)
    + `<path class="trace" d="M16 62h30l8-22 12 40 9-26 6 8h55" fill="none" stroke="#5fd39c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`)
  + box(376, 92, 88, 104, 34, 5) + flat(376, 92, 93, [0, 1, 2].map(r => rect(6, 5 + r*9, 92, 6, '#c3c8c2', 1.5)).join('')) + box(492, 98, 88, 18, 26, 6, dark)
  + box(600, 30, 0, 46, 104, 112) + front(600, 134, 112, rect(9, 10, 28, 6, ink, 2) + rect(9, 22, 28, 6, '#b4bab4', 2) + `<circle cx="23" cy="92" r="6" fill="none" stroke="${ink}" stroke-width="3"/>`));

const printer = () => object('printer', shadow(700, 320, 160, 130, 40)
  + box(716, 330, 84, 128, 18, 62) + front(728, 349, 158, rect(6, -30, 92, 84, '#fff', 2, `stroke="${ink}" stroke-width="2.200"`) + rect(18, -16, 48, 5, '#b4bab4', 2) + rect(18, -4, 66, 5, '#b4bab4', 2))
  + box(700, 320, 0, 160, 130, 92) + front(700, 450, 92, rect(12, 12, 40, 16, ink, 3) + rect(17, 17, 18, 6, '#ffc91a', 1.5) + rect(66, 14, 82, 6, '#b4bab4', 3) + rect(16, 44, 128, 13, ink, 3) + rect(16, 70, 128, 5, '#b4bab4', 2))
  + poly([[722, 450, 42], [838, 450, 42], [838, 500, 30], [722, 500, 30]], '#fff') + poly([[730, 463, 39], [800, 463, 39], [800, 468, 38], [730, 468, 38]], '#b4bab4', 'stroke="none"') + poly([[730, 475, 36], [822, 475, 36], [822, 480, 35], [730, 480, 35]], '#b4bab4', 'stroke="none"')
  + (() => { const [x, y] = point(846, 334, 92).map(f); return `<path d="M${x} ${y}v-54" stroke-width="6"/><g class="beacon"><circle class="glow" cx="${x}" cy="${y - 70}" r="40"/><path class="lamp" d="M${x - 14} ${y - 54}v-16a14 14 0 0 1 28 0v16z"/><path d="M${x - 18} ${y - 54}h36" stroke-width="5"/></g>`; })());

const router = () => object('router', shadow(30, 270, 136, 84, 18) + [[46, 278], [98, 278], [150, 278]].map(([x, y]) => { const [a, b] = point(x, y, 26).map(f); return `<path d="M${a} ${b}v-52" stroke-width="7"/><path d="M${a} ${b - 26}v-28" stroke-width="11"/>`; }).join('')
  + box(30, 270, 0, 136, 84, 30) + front(30, 354, 30, [0, 1, 2, 3].map(i => `<circle class="led l${i}" cx="${20 + i*16}" cy="15" r="4"/>`).join('') + rect(94, 11, 30, 8, ink, 2)));

const cart = () => object('cart', shadow(170, 600, 230, 130, 30)
  + box(174, 714, 0, 12, 12, 74) + box(382, 604, 0, 12, 12, 74) + box(382, 714, 0, 12, 12, 74) + box(166, 596, 74, 238, 138, 10)
  + box(186, 612, 84, 86, 50, 40, dark) + front(186, 662, 124, rect(0, 13, 86, 4, '#ffc91a') + rect(35, 9, 16, 12, '#f1f2ef', 2)) + (() => { const a = point(206, 637, 124).map(f), b = point(252, 637, 124).map(f); return `<path d="M${a}v-16L${b[0]} ${b[1] - 16}V${b[1]}" fill="none" stroke-width="6"/>`; })()
  + poly([[298, 640, 84], [390, 640, 84], [390, 624, 150], [298, 624, 150]], ink) + (() => `<path class="trace two" d="M${[[308, 636, 100], [326, 634, 106], [336, 630, 126], [348, 636, 98], [358, 632, 116], [380, 632, 116]].map(c => point(...c).map(f)).join('L')}" fill="none" stroke="#ffc91a" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/>`)()
  + box(298, 640, 84, 92, 62, 5) + flat(298, 640, 89, rect(8, 8, 76, 26, '#c3c8c2', 2) + rect(32, 40, 28, 15, '#dfe2dd', 2)));

// Ölçü aleti kopuk hatta "OL" (açık devre) gösterir; hat bağlanınca değer düşer.
const meter = () => object('meter', shadow(566, 668, 118, 196, 16) + box(566, 668, 0, 118, 196, 30, dark) + poly([[572, 674, 30], [678, 674, 30], [678, 858, 30], [572, 858, 30]], '#f1f2ef')
  + flat(572, 674, 30, rect(12, 12, 82, 48, ink, 5) + rect(17, 17, 72, 38, '#d8e6c8', 3) + `<text class="ol" x="53" y="46" text-anchor="middle" font-size="27">OL</text><text class="ohm" x="53" y="46" text-anchor="middle" font-size="25">0,2</text>`
    + `<circle cx="53" cy="106" r="31" fill="${ink}"/><circle cx="53" cy="106" r="21" fill="#ffc91a"/><path class="knob" d="M53 106V88" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>` + [0, 1, 2].map(i => `<circle cx="${23 + i*30}" cy="160" r="9" fill="${['#15171a', '#8d948d', '#d93a24'][i]}"/>`).join('')));

export function scene() {
  const tiles = Array.from({length: 23}, (_, i) => -900 + i*110).map(n => `M${point(n, -900).map(f)}L${point(n, 1600).map(f)}M${point(-900, n).map(f)}L${point(1600, n).map(f)}`).join('');
  const hazard = [[664, 284], [896, 284], [896, 594], [664, 594]];
  const probe = (from, by, to, name) => { const [a, b, c] = [point(...from), point(...by), point(...to)].map(p => p.map(f)); return `<path class="lead ${name}" d="M${a}Q${b} ${c}"/>`; };
  return `<svg class="scene" viewBox="-625 -196 1280 1090" preserveAspectRatio="xMidYMin slice" aria-hidden="true" stroke="${ink}" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round">
    <path class="tiles" d="${tiles}"/>
    <polygon points="${list(hazard)}" class="hazard"/>
    ${cable([[1500, 622], [560, 622], [470, 712], [470, 1700]], 'trunk', '--len:1900;--t:9s')}
    ${cable([[330, 392], [98, 392], [98, 354]], 'good', '--t:3.200s')}
    ${cable([[372, 320], [372, 210], [246, 84], [220, 84]], 'good', '--t:3.800s')}
    ${cable([[440, 320], [440, 272], [498, 214], [623, 214], [623, 134]], 'work', '--t:4.200s')}
    ${cable([[400, 430], [400, 500], [290, 610]], 'trunk')}
    ${cable([[470, 430], [470, 730]], 'trunk')}
    ${cable([[510, 376], [582, 376]], 'fault')}${cable([[632, 376], [700, 376]], 'fault')}${cable([[575, 376], [640, 376]], 'bridge')}
    ${stop(582, 376, 'fault')}${stop(632, 376, 'fault')}${stop(210, 392)}${stop(372, 250)}${stop(560, 214, 'work')}${stop(470, 540)}
    ${paint(98, 176, 'SUNUCU')}${paint(186, 356, 'AĞ')}${paint(446, 176, 'BİLGİSAYAR', 22, 'middle')}${paint(780, 567, 'YAZICI', 24, 'middle')}${paint(216, 754, 'SERVİS')}
    ${rack()}${router()}${desk()}${hub()}${printer()}${cart()}
    ${probe([602, 864, 30], [430, 900, 0], [582, 376, 0], 'black')}${probe([662, 864, 30], [760, 800, 0], [632, 376, 0], 'red')}
    ${meter()}
  </svg>`;
}

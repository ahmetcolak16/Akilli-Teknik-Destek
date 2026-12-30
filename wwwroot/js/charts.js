// Rapor grafikleri: teknisyen dağılımı (pasta) ve günlere göre açılan arızalar.
import {$, $$, esc, number, percent, avatarSlot, statusOrder, statusNames, dateKey} from './core.js';

// Avatar tonlarının grafik karşılığı. [dilim, üstündeki yazı]
const chartColors = [
  ['#c14d42','#fff'],['#e28b47','#15171a'],['#d8ae38','#15171a'],['#98a344','#15171a'],['#34794a','#fff'],['#38af8c','#15171a'],['#17808d','#fff'],
  ['#5dacdd','#15171a'],['#3b63b5','#fff'],['#7465cb','#fff'],['#9250af','#fff'],['#df7dad','#15171a'],['#875a3f','#fff'],['#5f7485','#fff']
];
// Rengin algısal (OKLab) konumu; iki nokta arasındaki uzaklık tonların ne kadar ayrıştığını verir.
const points = chartColors.map(([hex]) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)/255).map(c => c <= .04045 ? c/12.92 : ((c + .055)/1.055)**2.4);
  const l = Math.cbrt(.41222*r + .53633*g + .05145*b), m = Math.cbrt(.2119*r + .6807*g + .1074*b), s = Math.cbrt(.0883*r + .28172*g + .62998*b);
  return [.21045*l + .79362*m - .00407*s, 1.978*l - 2.42859*m + .45059*s, .0259*l + .78277*m - .80868*s];
});
/* Her teknisyen önce avatarının tonunu ister. Ton daha önce kaydedilmiş birininkine çok yakınsa boştaki en uzak
   tonu alır. Dağıtım filtrelenmemiş tam listeden yapıldığı için filtre ve yenileme rengi değiştirmez. */
export function technicianColors(staff) {
  const taken = [], colors = new Map();
  for (const {teknisyen_id, ad_soyad} of [...staff].sort((a, b) => a.teknisyen_id - b.teknisyen_id)) {
    const gap = slot => Math.min(...taken.map(other => Math.hypot(...points[slot].map((v, i) => v - points[other][i]))));
    let slot = avatarSlot(ad_soyad);
    if (gap(slot) < .14) slot = chartColors.reduce((best, _, i) => gap(i) > gap(best) ? i : best, slot);
    if (taken.push(slot) === chartColors.length) taken.length = 0;
    colors.set(teknisyen_id, chartColors[slot]);
  }
  return colors;
}

const polar = (radius, turn) => [radius*Math.sin(turn*2*Math.PI), -radius*Math.cos(turn*2*Math.PI)].map(v => v.toFixed(3));
// Tam tur tek yay olarak çizilemez; tek teknisyenin dilimi iki yarım yaydan oluşan dairedir.
const slicePath = (radius, from, to) => to - from > .9999
  ? `M0-${radius}A${radius} ${radius} 0 1 1 0 ${radius}A${radius} ${radius} 0 1 1 0-${radius}z`
  : `M0 0L${polar(radius, from)}A${radius} ${radius} 0 ${to - from > .5 ? 1 : 0} 1 ${polar(radius, to)}z`;

/* Görünen dilimler hareket eder; fareyi, dokunmayı ve odağı üstteki saydam ve sabit dilimler alır.
   Böylece büyüyen dilim imlecin altından kaçıp titremeye yol açmaz. */
export function pieChart(rows, colors) {
  const parts = rows.filter(row => row.adet > 0), total = parts.reduce((sum, row) => sum + row.adet, 0);
  let turn = 0;
  const slices = parts.map(({teknisyen_id: id, ad_soyad: name, adet}) => {
    const share = adet/total, from = turn, to = turn += share, middle = (from + to)/2, whole = parts.length === 1;
    const [fill, ink] = colors.get(id) || chartColors.at(-1);
    const [dx, dy] = whole ? [0, 0] : polar(6, middle), [x, y] = whole ? [0, 0] : polar(64, middle);
    return {
      shape: `<g class="slice" data-slice="${id}" style="--dx:${dx}px;--dy:${dy}px"><path class="${whole ? 'whole' : ''}" fill="${fill}" d="${slicePath(96, from, to)}"/>${share >= .07 ? `<text x="${x}" y="${y}" fill="${ink}">%${Math.round(share*100)}</text>` : ''}</g>`,
      target: `<path data-tech="${id}" role="option" aria-selected="false" tabindex="-1" d="${slicePath(106, from, to)}" aria-label="${esc(name)}, ${adet} açık görev, ${percent(share)}"/>`
    };
  });
  return `<div class="pie">${total ? `<svg viewBox="-110 -110 220 220" role="listbox" aria-label="Açık görevlerin teknisyenlere dağılımı"><g aria-hidden="true">${slices.map(s => s.shape).join('')}</g>${slices.map(s => s.target).join('')}</svg>`
    : '<svg viewBox="-110 -110 220 220" aria-hidden="true"><circle class="pie-empty" r="94"/></svg>'}<div class="pie-info"><strong></strong><span></span></div></div>`;
}
export function bindPie(section, rows, colors) {
  const pie = $('.pie', section), [title, note] = $('.pie-info', pie).children;
  const total = rows.reduce((sum, row) => sum + row.adet, 0), targets = $$('[data-tech]', pie);
  // Fare ile üzerine gelinen dilim, klavye veya dokunmayla seçilenin önüne geçer.
  let hovered = null, picked = null, touch = false;
  const paint = () => {
    const id = hovered ?? picked, row = rows.find(item => String(item.teknisyen_id) === id);
    pie.classList.toggle('picking', Boolean(row));
    title.textContent = title.title = row ? row.ad_soyad : 'Toplam iş yükü';
    note.textContent = row ? `${number(row.adet)} açık görev · ${percent(row.adet/total)}` : total ? `${number(total)} açık görev` : 'Açık görev yok';
    title.style.setProperty('--dot', row ? colors.get(row.teknisyen_id)?.[0] : 'transparent');
    title.classList.toggle('dot', Boolean(row));
    for (const slice of $$('.slice', pie)) slice.classList.toggle('on', slice.dataset.slice === id);
    for (const line of $$('tr[data-tech]', section)) line.classList.toggle('lit', line.dataset.tech === id);
    for (const target of targets) target.setAttribute('aria-selected', String(target.dataset.tech === id));
  };
  const techOf = event => event.target.closest('[data-tech]')?.dataset.tech ?? null;
  const hover = id => { if (id !== hovered) { hovered = id; paint(); } };
  const pick = id => { picked = id; paint(); };
  if (targets.length) targets[0].tabIndex = 0;
  section.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') hover(techOf(event)); });
  section.addEventListener('pointerleave', () => hover(null));
  section.addEventListener('pointerdown', event => { touch = event.pointerType === 'touch'; });
  // Fareyle basmak odak bırakmaz; yoksa imleç ayrılınca dilim seçili kalırdı.
  pie.addEventListener('mousedown', event => event.preventDefault());
  section.addEventListener('click', event => { if (touch) pick(techOf(event) === picked ? null : techOf(event)); });
  pie.addEventListener('focusin', event => pick(techOf(event)));
  pie.addEventListener('focusout', () => pick(null));
  pie.addEventListener('keydown', event => {
    const at = targets.indexOf(event.target);
    if (at < 0) return;
    if (event.key === 'Escape') return pick(null);
    const next = {ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: targets.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    targets[at].tabIndex = -1;
    const target = targets[(next + targets.length) % targets.length];
    target.tabIndex = 0;
    target.focus({preventScroll: true});
  });
  paint();
}

/* Açılan arızalar: her nokta bir kayıt, rengi bugünkü durumu. Aralık uzadıkça sütun gün, hafta, ay olur. */
const DAY = 86400000, utc = key => Date.parse(key + 'T00:00Z'), keyOf = time => new Date(time).toISOString().slice(0, 10);
const write = (time, parts) => new Date(time).toLocaleDateString('tr-TR', {...parts, timeZone: 'UTC'});
export function openings(tickets, {ilk, son}) {
  if (!tickets.length) return '';
  const days = tickets.map(t => utc(dateKey(t.acilis_zamani)));
  let last = Math.max(...days, son ? Math.min(utc(son), utc(dateKey(Date.now()))) : utc(dateKey(Date.now())));
  let first = Math.min(...days, ilk ? utc(ilk) : Infinity);
  if ((last - first)/DAY < 13) first = last - 13*DAY;
  const span = (last - first)/DAY + 1, unit = span <= 45 ? 'gün' : span <= 300 ? 'hafta' : 'ay';
  const start = time => {
    const date = new Date(time);
    if (unit === 'hafta') return time - (date.getUTCDay() + 6) % 7*DAY;
    return unit === 'ay' ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth()) : time;
  };
  const next = time => unit === 'gün' ? time + DAY : unit === 'hafta' ? time + 7*DAY : Date.UTC(new Date(time).getUTCFullYear(), new Date(time).getUTCMonth() + 1);
  const buckets = new Map();
  for (let time = start(first); time <= last; time = next(time)) buckets.set(time, []);
  tickets.forEach((t, i) => buckets.get(start(days[i]))?.push(t));
  const peak = Math.max(...[...buckets.values()].map(rows => rows.length)), dots = peak <= 9, every = Math.ceil(buckets.size/7);
  const label = time => unit === 'ay' ? write(time, {month: 'long', year: 'numeric'}) : unit === 'hafta' ? `${write(time, {day: 'numeric', month: 'short'})} – ${write(time + 6*DAY, {day: 'numeric', month: 'short'})}` : write(time, {day: 'numeric', month: 'long', weekday: 'long'});
  return `<figure class="openings ${dots ? 'dots' : 'solid'}" style="--peak:${peak}"><ol>${[...buckets].map(([time, rows], i) => {
    const counts = statusOrder.map(key => [key, rows.filter(t => t.durum === key).length]).filter(([, n]) => n).reverse();
    const text = `${label(time)}\n${rows.length ? `${rows.length} arıza açıldı` : 'Arıza açılmadı'}${counts.map(([key, n]) => `\n${n} ${statusNames[key].toLocaleLowerCase('tr-TR')}`).join('')}`;
    return `<li data-tip="${text}"><span class="sr-only">${text}</span><div aria-hidden="true">${counts.map(([key, n]) => dots ? `<i class="${key}"></i>`.repeat(n) : `<i class="${key}" style="flex-grow:${n}"></i>`).join('')}${dots ? '' : `<u style="flex-grow:${peak - rows.length}"></u>`}</div>
      <span class="tick" aria-hidden="true">${(buckets.size - 1 - i) % every === 0 ? write(time, unit === 'ay' ? {month: 'short'} : {day: 'numeric', month: 'short'}) : ''}</span></li>`;
  }).join('')}</ol><figcaption>${statusOrder.map(key => `<span class="${key}"><i></i>${statusNames[key]}</span>`).join('')}<span class="note">${dots ? 'Her nokta bir arıza' : `En yüksek ${peak}`}, sütunlar ${unit}</span></figcaption></figure>`;
}

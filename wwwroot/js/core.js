// Ortak durum, sunucu istekleri, biçimlendirme ve küçük görsel parçalar.
import {icon} from './icons.js';

export const state = {user: null, devices: [], technicians: [], tickets: [], order: [], loads: new Map()};

export const statusNames = {acik: 'Açık', inceleniyor: 'İnceleniyor', cozuldu: 'Çözüldü'};
export const statusOrder = Object.keys(statusNames);
export const priorityNames = {dusuk: 'Düşük', normal: 'Normal', yuksek: 'Yüksek'};
export const roles = {yonetici: 'Yönetici', kullanici: 'Kullanıcı'};

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export async function request(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api/' + path, {
    method, headers: {'Content-Type': 'application/json', 'X-Destek': '1'},
    body: body ? JSON.stringify(body) : undefined
  }).catch(() => { throw new Error('Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.'); });
  if (response.status === 401) { location.reload(); return new Promise(() => {}); }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || (response.status === 403
    ? 'Bu işlem için yetkiniz yok.' : 'İşlem tamamlanamadı. Alanları kontrol edin.'));
  return data;
}

/* Metin -------------------------------------------------------------------- */
// "Yazici" ile "Yazıcı", "IT" ile "it" eşleşsin diye Türkçe küçük harfe çevrilip işaretler atılır.
export const fold = text => String(text ?? '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
export const matches = (query, ...fields) => {
  const text = fold(fields.join(' '));
  return fold(query).split(/\s+/).every(word => text.includes(word));
};
export const number = value => value.toLocaleString('tr-TR');
export const percent = share => share.toLocaleString('tr-TR', {style: 'percent', maximumFractionDigits: 1});

/* Zaman -------------------------------------------------------------------- */
const zone = {timeZone: 'Europe/Istanbul'};
export const day = value => new Date(value).toLocaleDateString('tr-TR', {day: 'numeric', month: 'short', year: 'numeric', ...zone});
export const clock = value => new Date(value).toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit', ...zone});
export const moment = value => `<time datetime="${esc(value)}">${day(value)}, ${clock(value)}</time>`;
// Bir anın İstanbul takvimindeki günü: 2026-12-27
export const dateKey = value => new Date(value).toLocaleDateString('sv-SE', zone);
export function duration(minutes, short = false) {
  const total = Math.round(minutes);
  if (total < 1) return '< 1 dk';
  const [d, h, m] = [Math.floor(total/1440), Math.floor(total%1440/60), total%60];
  if (d) return `${d} gün${h && !short ? ` ${h} sa` : ''}`;
  return h ? `${h} sa${m && !short ? ` ${m} dk` : ''}` : `${m} dk`;
}
export const minutesBetween = (from, to = Date.now()) => (new Date(to) - new Date(from))/60000;
export function ago(value) {
  const minutes = minutesBetween(value);
  if (minutes < 1) return 'az önce';
  return minutes < 45*1440 ? duration(minutes, true) + ' önce' : day(value);
}
export const agoTime = value => `<time datetime="${esc(value)}" title="${day(value)}, ${clock(value)}">${ago(value)}</time>`;

/* Kişi renkleri ------------------------------------------------------------ */
// Avatar rengi tam addan türetilir: aynı kişi her ekranda aynı rengi alır. [zemin, yazı]
const avatarColors = [
  ['#fbd5d0','#8c1d18'],['#ffdcc2','#7a3a00'],['#fbe3a6','#644600'],['#e6e9a8','#4b5200'],['#c9ecc4','#1d5a1f'],
  ['#b9ecd6','#00573f'],['#b5e9ea','#00535a'],['#c3e4fb','#0a4c78'],['#cfdcff','#1f3f96'],['#dcd6ff','#43309c'],
  ['#ecd2fb','#66218a'],['#ffd1e6','#8a1553'],['#ead9cb','#5e3c22'],['#d5dde3','#36474f']
];
export function avatarSlot(name) {
  let hash = 2166136261;
  for (const letter of name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  hash ^= hash >>> 15;
  return (hash >>> 0) % avatarColors.length;
}
export function avatar(name, className = '') {
  const [ground, text] = avatarColors[avatarSlot(name)];
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toLocaleUpperCase('tr-TR');
  return `<span class="avatar ${className}" aria-hidden="true" style="background:${ground};color:${text}">${esc(initials)}</span>`;
}
export const person = (name, note = '') => name
  ? `<span class="person">${avatar(name)}<span class="person-text"><span>${esc(name)}</span>${note ? `<small>${note}</small>` : ''}</span></span>`
  : `<span class="person none"><span class="avatar hollow" aria-hidden="true"></span><span class="person-text"><span>Atanmadı</span></span></span>`;

/* Durum ve öncelik işaretleri ---------------------------------------------- */
// Küçük hat: üç istasyon, ulaşılan yere kadar dolu. Durum renkle birlikte konumla da okunur.
export function miniLine(status) {
  const at = statusOrder.indexOf(status);
  return `<svg class="mini-line" width="40" height="12" viewBox="0 0 40 12" aria-hidden="true">
    <path d="M6 6H34" stroke="var(--line-2)" stroke-width="3"/>${at ? `<path d="M6 6H${6 + at*14}" stroke="currentColor" stroke-width="3"/>` : ''}
    ${statusOrder.map((_, i) => i === at ? `<circle cx="${6 + i*14}" cy="6" r="4.250" fill="var(--surface)" stroke="currentColor" stroke-width="3"/>`
      : `<circle cx="${6 + i*14}" cy="6" r="2.750" fill="${i < at ? 'currentColor' : 'var(--line-2)'}"/>`).join('')}</svg>`;
}
export const status = value => `<span class="status ${value}">${miniLine(value)}<span>${statusNames[value]}</span></span>`;
const levels = {dusuk: 1, normal: 2, yuksek: 3};
export const bars = value => `<svg class="bars" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${
  [1, 2, 3].map(n => `<rect x="${n*5 - 5}" y="${13 - n*4}" width="3.500" height="${n*4 + 1}" rx="1" ${n > levels[value] ? 'opacity=".2"' : ''}/>`).join('')}</svg>`;
export const priority = value => `<span class="priority ${value}">${bars(value)}<span>${priorityNames[value]}</span></span>`;
export const tag = code => `<span class="tag">${esc(code)}</span>`;
export const mark = (text, query) => {
  // Aranan ilk kelimeyi, işaretlerden arındırılmış metindeki yerinden bularak vurgular.
  const word = fold(query).split(/\s+/)[0], raw = String(text ?? '');
  const at = word ? [...raw].map(fold).join('').indexOf(word) : -1;
  return at < 0 || fold(raw).length !== raw.length ? esc(raw)
    : esc(raw.slice(0, at)) + '<mark>' + esc(raw.slice(at, at + word.length)) + '</mark>' + esc(raw.slice(at + word.length));
};

// Cihaz türü serbest metindir; bilinen kelimelerden simge seçilir, tanınmayan tür genel simgeyi alır.
const kinds = [['yazici|printer|tarayici|fotokopi','yazici'],['dizustu|laptop|notebook','dizustu'],['sunucu|server|depolama|nas','sunucu'],
  ['projeksiyon|projektor','projeksiyon'],['kablosuz|wifi|erisim|access','kablosuz'],['ag |switch|router|modem|yonlendirici|anahtar','ag'],
  ['kamera','kamera'],['telefon|santral','telefon'],['ekran|monitor|televizyon','ekran'],['guc|ups|elektrik','guc'],['bilgisayar|masaustu|pc','bilgisayar']];
export const deviceKind = type => kinds.find(([words]) => new RegExp(words).test(fold(type) + ' '))?.[1] ?? 'cihaz';
export const deviceIcon = (type, size = 18) => `<span class="device-icon" aria-hidden="true">${icon(deviceKind(type), size)}</span>`;

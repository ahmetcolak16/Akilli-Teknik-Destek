// Cihaz, teknisyen ve kullanıcı kayıtları.
import {$, state, esc, request, matches, mark, number, roles, person, avatar, tag, deviceIcon} from './core.js';
import {icon} from './icons.js';
import {empty} from './line.js';
import {field, select, suggest, drawer, confirmDelete} from './layers.js';
import {loadStaff} from './tickets.js';

const openCount = (key, id) => state.tickets.filter(t => t[key] === id && t.durum !== 'cozuldu').length;
const totalCount = (key, id) => state.tickets.filter(t => t[key] === id).length;
const load = count => `<span class="load ${count ? '' : 'none'}">${count ? `<b>${number(count)}</b>&nbsp;görev` : 'Boşta'}</span>`;

export const catalog = {
  cihaz: {
    title: 'Cihazlar', noun: 'Cihaz', name: d => d.cihaz_adi, search: d => [d.envanter_no, d.cihaz_adi, d.tur, d.konum],
    columns: {
      ad: ['Cihaz', d => d.cihaz_adi, (d, q) => `<span class="entity">${deviceIcon(d.tur)}<span><b>${mark(d.cihaz_adi, q)}</b><small>${mark(d.tur, q)}</small></span></span>`],
      no: ['Envanter no', d => d.envanter_no, d => tag(d.envanter_no)],
      konum: ['Konum', d => d.konum, (d, q) => mark(d.konum, q)],
      ariza: ['Arızalar', d => openCount('cihaz_id', d.cihaz_id)*1000 + totalCount('cihaz_id', d.cihaz_id), d => {
        const open = openCount('cihaz_id', d.cihaz_id), total = totalCount('cihaz_id', d.cihaz_id);
        return total ? `<a class="faults ${open ? 'has' : ''}" href="#ariza?ara=${encodeURIComponent(d.envanter_no)}">${open ? `<b>${number(open)} süren</b>` : ''}<small>Toplam ${number(total)}</small></a>` : '<span class="muted">Kayıt yok</span>';
      }]
    },
    facts: d => [tag(d.envanter_no), esc(d.tur), esc(d.konum)],
    fields: d => field('Envanter no', 'envanter', d.envanter_no) + field('Cihaz adı', 'ad', d.cihaz_adi)
      + suggest('Tür', 'tur', d.tur, state.entries.map(e => e.tur)) + suggest('Konum', 'konum', d.konum, state.entries.map(e => e.konum))
  },
  teknisyen: {
    title: 'Teknisyenler', noun: 'Teknisyen', name: t => t.ad_soyad, search: t => [t.ad_soyad, t.uzmanlik],
    columns: {
      ad: ['Teknisyen', t => t.ad_soyad, (t, q) => `<span class="entity">${avatar(t.ad_soyad)}<b>${mark(t.ad_soyad, q)}</b></span>`],
      uzmanlik: ['Uzmanlık', t => t.uzmanlik, (t, q) => mark(t.uzmanlik, q)],
      yuk: ['Açık görev', t => state.loads.get(t.teknisyen_id) ?? 0, t => {
        const count = state.loads.get(t.teknisyen_id) ?? 0;
        return count ? `<a class="load-link" href="#ariza?teknisyen=${t.teknisyen_id}">${load(count)}</a>` : load(0);
      }],
      durum: ['Durum', t => t.aktif_mi ? 0 : 1, t => `<span class="state ${t.aktif_mi ? 'on' : ''}">${t.aktif_mi ? 'Aktif' : 'Pasif'}</span>`]
    },
    facts: t => [esc(t.uzmanlik), t.aktif_mi ? 'Aktif' : 'Pasif'],
    fields: t => field('Ad soyad', 'ad', t.ad_soyad) + field('Uzmanlık', 'uzmanlik', t.uzmanlik) + select('Durum', 'aktif', {true: 'Aktif', false: 'Pasif'}, t.aktif_mi ?? true),
    values: form => ({...form, aktif: form.aktif === 'true'})
  },
  kullanici: {
    title: 'Kullanıcılar', noun: 'Kullanıcı', name: u => u.ad_soyad, search: u => [u.ad_soyad, u.e_posta, roles[u.rol]],
    columns: {
      ad: ['Kullanıcı', u => u.ad_soyad, (u, q) => `<span class="entity">${avatar(u.ad_soyad)}<span><b>${mark(u.ad_soyad, q)}</b>${u.kullanici_id === state.user.id ? '<small>Siz</small>' : ''}</span></span>`],
      eposta: ['E-posta', u => u.e_posta, (u, q) => mark(u.e_posta, q)],
      rol: ['Rol', u => u.rol, u => `<span class="role ${u.rol}">${roles[u.rol]}</span>`],
      bildirim: ['Bildirdiği arıza', u => totalCount('bildiren_id', u.kullanici_id), u => totalCount('bildiren_id', u.kullanici_id) ? number(totalCount('bildiren_id', u.kullanici_id)) : '<span class="muted">Yok</span>']
    },
    facts: u => [esc(u.e_posta), roles[u.rol]],
    fields: u => field('Ad soyad', 'ad', u.ad_soyad) + field('E-posta', 'email', u.e_posta, {type: 'email', max: 254}) + select('Rol', 'rol', roles, u.rol || 'kullanici')
      + field(u.kullanici_id ? 'Yeni parola' : 'Parola', 'password', '', {type: 'password', required: !u.kullanici_id, hint: u.kullanici_id ? 'Değişmeyecekse boş bırakın.' : 'En az 8 karakter kullanın.'})
  }
};
const idOf = (page, row) => row[page + '_id'];
let sort = {};

function paint(page, query) {
  const {columns, search, noun, name} = catalog[page];
  const by = sort[page] ||= {key: 'ad', down: false}, value = columns[by.key][1];
  const rows = state.entries.filter(row => !query || matches(query, ...search(row)))
    .sort((a, b) => { const [x, y] = [value(a), value(b)]; return (typeof x === 'string' ? x.localeCompare(y, 'tr') : x - y)*(by.down ? -1 : 1); });
  $('#results').innerHTML = rows.length ? `<table class="grid catalog ${page}" role="table"><thead role="rowgroup"><tr role="row">${Object.entries(columns).map(([key, [title]]) =>
      `<th role="columnheader" scope="col" class="c-${key}" aria-sort="${by.key === key ? by.down ? 'descending' : 'ascending' : 'none'}"><button type="button" data-act="sort" data-key="${key}">${title}${icon(by.key === key ? by.down ? 'azalan' : 'artan' : 'sirala', 14)}</button></th>`).join('')}<th role="columnheader" class="c-act"><span class="sr-only">İşlemler</span></th></tr></thead>
    <tbody role="rowgroup">${rows.map(row => `<tr role="row">${Object.entries(columns).map(([key, [title, , body]]) => `<td role="cell" class="c-${key}" data-label="${title}">${body(row, query)}</td>`).join('')}
      <td role="cell" class="c-act"><div><button type="button" class="ghost icon-only" data-act="edit" data-id="${idOf(page, row)}" aria-label="${esc(name(row))}: düzenle" title="Düzenle">${icon('duzenle', 17)}</button>
      ${page === 'kullanici' && row.kullanici_id === state.user.id ? '<span class="icon-only"></span>' : `<button type="button" class="ghost icon-only" data-act="delete" data-id="${idOf(page, row)}" aria-label="${esc(name(row))}: sil" title="Sil">${icon('sil', 17)}</button>`}</div></td></tr>`).join('')}</tbody></table>`
    : query ? empty('yok', `“${esc(query)}” ile eşleşen kayıt yok.`, '<button type="button" class="secondary" data-act="reset">Aramayı temizle</button>')
    : empty('bos', `Henüz ${noun.toLocaleLowerCase('tr-TR')} eklenmedi.`, `<button type="button" class="accent" data-act="new">${icon('ekle')}${noun} ekle</button>`);
  $('#total').textContent = query ? `${number(rows.length)} / ${number(state.entries.length)}` : number(state.entries.length);
  $('#live').textContent = `${rows.length} kayıt listelendi.`;
}
export async function catalogPage(main, {page, params}, current) {
  const [entries, tickets] = await Promise.all([request(page === 'cihaz' ? 'cihaz' : 'yonetim/' + page), request('ariza'), loadStaff()]);
  if (!current()) return;
  Object.assign(state, {entries, tickets});
  const {title, noun} = catalog[page];
  main.innerHTML = `<header class="page-head"><h1 tabindex="-1">${title} <span id="total" class="total"></span></h1><button type="button" class="accent" data-act="new">${icon('ekle')}${noun} ekle</button></header>
    <form id="filter" class="toolbar"><div class="search">${icon('ara', 17)}<input type="search" name="ara" value="${esc(params.ara)}" placeholder="${title} içinde ara" aria-label="${title} içinde ara" autocomplete="off"><kbd aria-hidden="true">/</kbd></div></form><div id="results"></div>`;
  paint(page, params.ara || '');
}
export const searchCatalog = (page, params) => paint(page, params.ara || '');
export function sortCatalog(page, key, params) {
  sort[page] = {key, down: sort[page].key === key ? !sort[page].down : ['ariza', 'yuk', 'bildirim'].includes(key)};
  paint(page, params.ara || '');
  $(`[data-act="sort"][data-key="${key}"]`).focus();
}
export function catalogEditor(page, id) {
  const {noun, fields, values = form => form} = catalog[page], row = state.entries.find(item => idOf(page, item) === id) || {};
  drawer({title: `${noun} ${id ? 'düzenle' : 'ekle'}`, fields: fields(row), submit: id ? 'Kaydet' : `${noun} ekle`, done: `${noun} ${id ? 'güncellendi' : 'eklendi'}.`,
    action: form => request(`yonetim/${page}/${id || 0}`, values(form))});
}
export function deleteEntry(page, id) {
  const {noun, name, facts} = catalog[page], row = state.entries.find(item => idOf(page, item) === id);
  confirmDelete({noun, name: name(row), facts: facts(row), action: () => request(`yonetim/${page}/${id}`, null, 'DELETE')});
}

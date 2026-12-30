// Arıza listesi, arıza detayı ve arıza formu.
import {$, $$, state, esc, request, matches, mark, number, status, statusNames, statusOrder, priority, priorityNames, bars, person, avatar, tag, deviceIcon,
  day, clock, moment, agoTime, duration, minutesBetween} from './core.js';
import {icon} from './icons.js';
import {overview, fitBeads, track, empty} from './line.js';
import {barcode} from './barcode.js';
import {select, field, devicePick, dateRange, drawer, confirmDelete, menus, notify} from './layers.js';
import {navigate, refresh, setParams} from './router.js';

/* Filtreler ---------------------------------------------------------------- */
const keys = ['durum', 'oncelik', 'teknisyen', 'ilk', 'son'];
const pickFilters = params => Object.fromEntries(keys.filter(key => params[key]).map(key => [key, params[key]]));
const query = filter => { const text = new URLSearchParams(filter).toString(); return text && '?' + text; };
export function filterBar(params, {search = true} = {}) {
  const staff = Object.fromEntries(state.technicians.map(t => [t.teknisyen_id, t.ad_soyad]));
  const count = Object.keys(pickFilters(params)).length;
  return `<form id="filter" class="toolbar" aria-label="Filtreler">
    ${search ? `<div class="search">${icon('ara', 17)}<input type="search" name="ara" value="${esc(params.ara)}" placeholder="Listede ara" aria-label="Listede ara" autocomplete="off"><kbd aria-hidden="true">/</kbd></div>` : ''}
    <button type="button" class="secondary filter-toggle" data-act="filters" aria-expanded="false" aria-controls="filters">${icon('filtre', 17)}Filtreler<span class="count" ${count ? '' : 'hidden'}>${count}</span></button>
    <div class="filters" id="filters">
      ${select('Durum', 'durum', statusNames, params.durum, 'Tümü')}
      ${select('Öncelik', 'oncelik', priorityNames, params.oncelik, 'Tümü')}
      ${state.user.yonetici ? select('Teknisyen', 'teknisyen', staff, params.teknisyen, 'Tümü') : ''}
      ${dateRange(params)}
      <button type="button" class="ghost reset" data-act="reset" ${count || params.ara ? '' : 'hidden'}>${icon('kapat', 15)}Temizle</button>
    </div></form>`;
}
export const loadStaff = async () => {
  if (!state.user.yonetici) return;
  const [technicians, report] = await Promise.all([request('yonetim/teknisyen'), request('yonetim/rapor')]);
  state.technicians = technicians;
  state.loads = new Map(report.yukler.map(row => [row.teknisyen_id, row.adet]));
};
export const fetchTickets = params => request('ariza' + query(pickFilters(params)));

/* Liste -------------------------------------------------------------------- */
let sort = {key: 'no', down: true};
const columns = {ariza: ['Arıza', 'no'], durum: ['Durum', 'durum'], oncelik: ['Öncelik', 'oncelik'], teknisyen: ['Teknisyen', 'teknisyen'], acilis: ['Açılış', 'acilis']};
const sorters = {
  no: t => t.ariza_id, durum: t => statusOrder.indexOf(t.durum), oncelik: t => Object.keys(priorityNames).indexOf(t.oncelik),
  teknisyen: t => t.teknisyen || '', acilis: t => t.acilis_zamani
};
const compare = (a, b) => typeof a === 'string' ? a.localeCompare(b, 'tr') : a - b;
function sorted(rows) {
  const by = sorters[sort.key];
  return [...rows].sort((a, b) => (compare(by(a), by(b)) || a.ariza_id - b.ariza_id)*(sort.down ? -1 : 1));
}
// Yönetici durum, öncelik ve teknisyeni satırdan değiştirebilir; diğer kullanıcılar yalnızca görür.
const cell = (kind, ticket, label, body, width) => state.user.yonetici
  ? `<button type="button" class="cell" role="combobox" data-menu="${kind}" data-id="${ticket.ariza_id}" data-width="${width}" aria-haspopup="listbox" aria-expanded="false" aria-label="#${ticket.ariza_id} ${label}, değiştir">${body}${icon('ac', 14)}</button>` : body;
const row = (t, ara) => `<tr role="row" class="${t.durum}">
  <td role="cell" class="c-ariza"><span class="no">#${t.ariza_id}</span><div><a class="row-link" href="#ariza/${t.ariza_id}">${mark(t.baslik, ara)}</a>
    <small>${tag(t.envanter_no)}<span>${mark(t.cihaz_adi, ara)}</span><span class="place">${mark(t.konum, ara)}</span></small></div></td>
  <td role="cell" class="c-durum">${cell('status', t, `durumu ${statusNames[t.durum]}`, status(t.durum), 200)}</td>
  <td role="cell" class="c-oncelik">${cell('priority', t, `önceliği ${priorityNames[t.oncelik]}`, priority(t.oncelik), 170)}</td>
  <td role="cell" class="c-teknisyen">${t.durum === 'cozuldu' ? person(t.teknisyen) : cell('technician', t, `teknisyeni ${t.teknisyen || 'atanmadı'}`, person(t.teknisyen), 300)}</td>
  <td role="cell" class="c-acilis">${agoTime(t.acilis_zamani)}</td></tr>`;

let base = [], listed = [];
function paintRows(params) {
  const ara = params.ara || '', rows = sorted(ara ? listed.filter(t => matches(ara, '#' + t.ariza_id, t.baslik, t.envanter_no, t.cihaz_adi, t.konum, t.teknisyen, t.bildiren)) : listed);
  state.order = rows.map(t => t.ariza_id);
  const filtered = ara || Object.keys(pickFilters(params)).length;
  $('#results').innerHTML = rows.length ? `<table class="grid tickets" role="table"><thead role="rowgroup"><tr role="row">${Object.entries(columns).map(([key, [title, by]]) =>
      `<th role="columnheader" scope="col" class="c-${key}" aria-sort="${sort.key === by ? sort.down ? 'descending' : 'ascending' : 'none'}"><button type="button" data-act="sort" data-key="${by}">${title}${icon(sort.key === by ? sort.down ? 'azalan' : 'artan' : 'sirala', 14)}</button></th>`).join('')}</tr></thead>
      <tbody role="rowgroup">${rows.map(t => row(t, ara)).join('')}</tbody></table>`
    : filtered ? empty('yok', 'Bu ölçütlere uyan arıza yok.', '<button type="button" class="secondary" data-act="reset">Filtreleri temizle</button>')
    : empty('bos', state.user.yonetici ? 'Hat açık: bekleyen arıza yok.' : 'Henüz bir arıza bildirmediniz.', `<button type="button" class="accent" data-act="new">${icon('ekle')}Arıza bildir</button>`);
  $('#live').textContent = rows.length ? `${rows.length} arıza listelendi.` : 'Arıza bulunamadı.';
  $('.reset').hidden = !filtered;
  const count = Object.keys(pickFilters(params)).length;
  Object.assign($('.count'), {hidden: !count, textContent: count});
}
export async function loadList(params) {
  // Hat bütün durumları, liste seçili durumu gösterir; ikisi de sunucudaki filtreden gelir.
  const {durum, ...rest} = params;
  const [all, some] = await Promise.all([fetchTickets(rest), durum ? fetchTickets(params) : null, loadStaff()]);
  return [all, some || all];
}
export async function ticketList(main, {params}, current) {
  const [all, some] = await loadList(params);
  if (!current()) return;
  [base, listed] = [all, some];
  state.tickets = all;
  main.innerHTML = `<header class="page-head"><h1 tabindex="-1">${state.user.yonetici ? 'Arıza kayıtları' : 'Arızalarım'}</h1>
      <button type="button" class="accent" data-act="new">${icon('ekle')}Arıza bildir</button></header>
    <div id="flow">${overview(base, params.durum)}</div>${filterBar(params)}<div id="results"></div>`;
  paintRows(params);
  const flow = $('#flow');
  fitBeads(flow);
  new ResizeObserver(() => flow.isConnected && fitBeads(flow)).observe(flow);
}
// Filtre değişince başlık ve araç çubuğu yerinde kalır; odak ve yazı kaybolmaz.
export async function updateList({params}, current) {
  const results = $('#results');
  results.setAttribute('aria-busy', 'true');
  try {
    const [all, some] = await loadList(params);
    if (!current()) return;
    [base, listed] = [all, some];
    state.tickets = all;
    $('#flow').innerHTML = overview(base, params.durum);
    fitBeads($('#flow'));
    paintRows(params);
  } finally { results.removeAttribute('aria-busy'); }
}
export const searchList = params => paintRows(params);
export function sortBy(key, params) {
  sort = {key, down: sort.key === key ? !sort.down : ['no', 'acilis', 'oncelik'].includes(key)};
  paintRows(params);
  $(`[data-act="sort"][data-key="${key}"]`)?.focus();
}

/* Hızlı işlemler: liste satırı ve detay sayfası aynı menüleri kullanır ------- */
const find = id => state.tickets.find(t => t.ariza_id === Number(id)) || (state.ticket?.ariza_id === Number(id) ? state.ticket : null);
async function change(work, message) {
  try {
    await work();
    const focus = document.activeElement?.dataset, selector = focus?.menu && `[data-menu="${focus.menu}"][data-id="${focus.id}"]`;
    await refresh();
    if (selector) $(selector)?.focus({preventScroll: true});
    notify(typeof message === 'function' ? message() : message, 'done');
  } catch (error) { notify(error.message); }
}
export const setProgress = (ticket, durum, oncelik) => change(() => request(`yonetim/ariza/${ticket.ariza_id}/durum`, {durum, oncelik}),
  durum !== ticket.durum ? `#${ticket.ariza_id} ${statusNames[durum]} durumuna geçti.` : `#${ticket.ariza_id} önceliği ${priorityNames[oncelik]} oldu.`);
export const assign = (ticket, teknisyen) => change(() => request(`yonetim/ariza/${ticket.ariza_id}/ata`, {teknisyen}),
  () => `#${ticket.ariza_id} için ${find(ticket.ariza_id)?.teknisyen || 'teknisyen'} görevlendirildi.`);

menus.status = ({dataset}) => { const ticket = find(dataset.id); return {
  items: statusOrder.map(key => [key, statusNames[key], status(key)]), selected: ticket.durum,
  choose: value => value !== ticket.durum && setProgress(ticket, value, ticket.oncelik)
}; };
menus.priority = ({dataset}) => { const ticket = find(dataset.id); return {
  items: Object.keys(priorityNames).reverse().map(key => [key, priorityNames[key], priority(key)]), selected: ticket.oncelik,
  choose: value => value !== ticket.oncelik && setProgress(ticket, ticket.durum, value)
}; };
menus.technician = ({dataset}) => {
  const ticket = find(dataset.id), load = t => state.loads.get(t.teknisyen_id) ?? 0;
  const free = state.technicians.filter(t => t.aktif_mi && t.teknisyen_id !== ticket.teknisyen_id).sort((a, b) => load(a) - load(b));
  return {
    items: free.length ? [['', 'İş yüküne göre seç', `<span class="tech-option"><span class="auto-icon">${icon('denge', 17)}</span><span><b>İş yüküne göre seç</b><small>En az açık görevi olan teknisyen</small></span></span>`],
      ...free.map(t => [String(t.teknisyen_id), t.ad_soyad, `<span class="tech-option">${avatar(t.ad_soyad)}<span>${esc(t.ad_soyad)}<small>${esc(t.uzmanlik)}</small></span><span class="load-count">${load(t) ? `${load(t)} görev` : 'Boşta'}</span></span>`])] : [],
    selected: null, note: free.length ? '' : ticket.teknisyen_id ? 'Yeniden atama için başka bir aktif teknisyen gerekli.' : 'Atama için aktif bir teknisyen gerekli.',
    choose: value => assign(ticket, Number(value) || null)
  };
};

/* Detay -------------------------------------------------------------------- */
export async function ticketDetail(main, {id}, current) {
  const [data, all] = await Promise.all([request('ariza/' + Number(id)), request('ariza'), loadStaff()]);
  if (!current()) return;
  const {ticket: t, history} = data, admin = state.user.yonetici;
  state.ticket = t;
  state.tickets = all;
  if (!state.order.includes(t.ariza_id)) state.order = all.map(item => item.ariza_id);
  const at = state.order.indexOf(t.ariza_id), previous = state.order[at - 1], next = state.order[at + 1];
  const step = (target, name, text) => `<a class="button ghost icon-only ${target ? '' : 'off'}" ${target ? `href="#ariza/${target}"` : 'aria-disabled="true"'} data-step="${name}" aria-label="${text}" title="${text}">${icon(name)}</a>`;
  const siblings = all.filter(item => item.cihaz_id === t.cihaz_id && item.ariza_id !== t.ariza_id);
  main.innerHTML = `<nav class="crumbs" aria-label="Sayfa yolu"><a href="#ariza${state.listQuery || ''}">${icon('geri', 17)}${admin ? 'Arıza kayıtları' : 'Arızalarım'}</a>
      ${state.order.length > 1 ? `<div class="pager"><span>${at + 1} / ${state.order.length}</span>${step(previous, 'onceki', 'Önceki arıza')}${step(next, 'sonraki', 'Sonraki arıza')}</div>` : ''}</nav>
    <header class="page-head detail-head"><h1 tabindex="-1"><span class="no">#${t.ariza_id}</span> ${esc(t.baslik)}</h1>
      ${admin ? `<div class="head-actions"><button type="button" class="secondary" data-act="edit-ticket">${icon('duzenle', 16)}Düzenle</button>
        <button type="button" class="secondary icon-only" data-act="delete-ticket" aria-label="Arızayı sil" title="Sil">${icon('sil', 17)}</button></div>` : ''}</header>
    <section class="track-panel" aria-label="Arızanın hattaki yeri">${track(t, history, admin)}<div class="plan" id="plan" hidden></div></section>
    <div class="detail">
      <div class="detail-main">
        <section><h2>Açıklama</h2><p class="description">${esc(t.aciklama)}</p></section>
        <section><h2>Cihaz</h2>${assetLabel(t)}
          ${siblings.length ? `<div class="siblings"><h3>Bu cihazın diğer kayıtları</h3><ul>${siblings.slice(0, 5).map(item =>
            `<li><a href="#ariza/${item.ariza_id}"><span class="no">#${item.ariza_id}</span><span>${esc(item.baslik)}</span></a>${status(item.durum)}${agoTime(item.acilis_zamani)}</li>`).join('')}</ul>
            ${siblings.length > 5 ? `<a class="all" href="#ariza?ara=${encodeURIComponent(t.envanter_no)}">Tümünü gör (${siblings.length + 1})</a>` : ''}</div>` : ''}</section>
        <section><h2>Geçmiş</h2><ol class="history">${history.map(g => `<li class="${g.yeni_durum}"><i></i><div><p><b>${statusNames[g.yeni_durum]}</b> durumuna geçti</p><small>${esc(g.ad_soyad)}, ${moment(g.islem_zamani)}</small></div></li>`).join('')}
          <li class="acik"><i></i><div><p><b>Arıza bildirildi</b></p><small>${esc(t.bildiren)}, ${moment(t.acilis_zamani)}</small></div></li></ol></section>
      </div>
      <aside class="props" aria-label="Kayıt bilgileri">${admin ? nextStep(t) : ''}
        <section><h2>Teknisyen</h2><div class="holder">${person(t.teknisyen, esc(state.technicians.find(x => x.teknisyen_id === t.teknisyen_id)?.uzmanlik ?? ''))}
          ${admin && t.durum !== 'cozuldu' && t.teknisyen_id ? `<button type="button" class="secondary small" role="combobox" data-menu="technician" data-id="${t.ariza_id}" data-width="300" aria-haspopup="listbox" aria-expanded="false" aria-label="Teknisyeni değiştir">Değiştir</button>` : ''}</div></section>
        <section><h2 id="priority-title">Öncelik</h2>${admin ? `<div class="segments" role="radiogroup" aria-labelledby="priority-title">${Object.entries(priorityNames).map(([key, name]) =>
          `<button type="button" role="radio" aria-checked="${key === t.oncelik}" tabindex="${key === t.oncelik ? 0 : -1}" data-act="priority" data-value="${key}">${bars(key)}${name}</button>`).join('')}</div>` : priority(t.oncelik)}</section>
        <section><h2>Kayıt</h2><dl class="facts"><dt>Bildiren</dt><dd>${esc(t.bildiren)}</dd><dt>Açılış</dt><dd>${moment(t.acilis_zamani)}</dd>
          ${t.cozum_zamani ? `<dt>Çözüm</dt><dd>${moment(t.cozum_zamani)}</dd><dt>Toplam süre</dt><dd>${duration(minutesBetween(t.acilis_zamani, t.cozum_zamani))}</dd>` : `<dt>Açık kaldığı süre</dt><dd>${duration(minutesBetween(t.acilis_zamani))}</dd>`}</dl></section>
      </aside></div>`;
}
const assetLabel = t => `<div class="asset"><div class="asset-code"><strong>${esc(t.envanter_no)}</strong>${barcode(t.envanter_no, 28)}</div>
  <dl><div><dt>Cihaz</dt><dd>${esc(t.cihaz_adi)}</dd></div><div><dt>Konum</dt><dd>${esc(t.konum)}</dd></div></dl></div>`;
// Kaydın durumuna göre tek bir asıl eylem önerilir.
function nextStep(t) {
  const step = !t.teknisyen_id && t.durum !== 'cozuldu'
    ? ['Bu arıza bir teknisyen bekliyor.', `<button type="button" class="accent" role="combobox" data-menu="technician" data-id="${t.ariza_id}" data-width="300" aria-haspopup="listbox" aria-expanded="false" aria-label="Teknisyen ata">${icon('teknisyen', 17)}Teknisyen ata</button>`]
    : t.durum === 'acik' ? ['Görevli belli, inceleme başlayabilir.', `<button type="button" class="accent" data-act="move" data-status="inceleniyor">İncelemeyi başlat${icon('ileri', 17)}</button>`]
    : t.durum === 'inceleniyor' ? ['Sorun giderildiyse kaydı kapatın.', `<button type="button" class="accent" data-act="move" data-status="cozuldu">${icon('onay', 17)}Çözüldü olarak işaretle</button>`]
    : ['Sorun sürüyorsa kaydı yeniden açın. Yeni bir teknisyen atamanız gerekir.', `<button type="button" class="secondary" data-act="move" data-status="acik">Yeniden aç</button>`];
  return `<section class="next-step"><h2>Sıradaki adım</h2><p>${step[0]}</p>${step[1]}</section>`;
}
export function plan(value) {
  const t = state.ticket, bar = $('#plan'), trackLine = $('.track');
  const target = value && value !== t.durum ? value : '';
  for (const button of $$('.stop-button[data-status]')) button.classList.toggle('planned', button.dataset.status === target);
  trackLine.classList.toggle('planning', Boolean(target));
  trackLine.style.setProperty('--to', statusOrder.indexOf(target || t.durum));
  bar.hidden = !target;
  if (!target) return;
  const effect = target === 'cozuldu' && t.teknisyen ? ` ${esc(t.teknisyen)} için açık görev kapanır.` : t.durum === 'cozuldu' ? ' Kayıt yeniden açılır ve yeni bir teknisyen bekler.' : '';
  bar.innerHTML = `<p>${status(t.durum)}${icon('ileri', 16)}${status(target)}<span>${effect}</span></p>
    <div><button type="button" class="ghost" data-act="plan" data-status="">Vazgeç</button><button type="button" class="primary" data-act="move" data-status="${target}">Güncelle</button></div>`;
  $('.primary', bar).focus({preventScroll: true});
}

/* Form --------------------------------------------------------------------- */
export async function ticketEditor(item = {}) {
  state.devices = await request('cihaz');
  if (!state.devices.length) return notify(state.user.yonetici ? 'Arıza bildirebilmek için önce bir cihaz ekleyin.' : 'Arıza bildirebilmek için önce yönetici bir cihaz eklemeli.');
  drawer({
    title: item.ariza_id ? 'Arızayı düzenle' : 'Arıza bildir',
    fields: devicePick(state.devices, item.cihaz_id) + '<div id="device-note" hidden></div>' + field('Başlık', 'baslik', item.baslik)
      + `<label class="field"><span>Açıklama</span><textarea name="aciklama" required maxlength="4000" rows="6">${esc(item.aciklama)}</textarea><small class="counter" aria-hidden="true"></small></label>`,
    submit: item.ariza_id ? 'Kaydet' : 'Arızayı bildir',
    done: item.ariza_id ? 'Arıza kaydı güncellendi.' : 'Arıza bildirildi.',
    action: async form => {
      const saved = await request('ariza/' + (item.ariza_id || 0), {...form, cihaz: Number(form.cihaz)});
      navigate('ariza/' + saved.id);
    }
  });
  const text = $('#editor textarea'), counter = $('#editor .counter');
  const count = () => { counter.textContent = `${number(text.value.length)} / 4.000`; };
  text.addEventListener('input', count);
  count();
  // Aynı cihaz için süren bir kayıt varsa bildirmeden önce hatırlatılır.
  $('#editor').addEventListener('devicechange', ({detail: device}) => {
    const note = $('#device-note'), open = device ? state.tickets.filter(t => t.cihaz_id === device.cihaz_id && t.durum !== 'cozuldu' && t.ariza_id !== item.ariza_id) : [];
    note.hidden = !open.length;
    note.innerHTML = open.length ? `<p>Bu cihaz için süren kayıt var:</p>${open.slice(0, 3).map(t => `<a href="#ariza/${t.ariza_id}" class="${t.durum}"><span class="no">#${t.ariza_id}</span> ${esc(t.baslik)}</a>`).join('')}` : '';
  });
}
export const deleteTicket = (t = state.ticket) => confirmDelete({
  noun: 'Arıza kaydı', name: t.baslik, facts: [`#${t.ariza_id}`, tag(t.envanter_no), esc(t.cihaz_adi)],
  action: async () => { await request('yonetim/ariza/' + t.ariza_id, null, 'DELETE'); navigate('ariza'); }
});
export {setParams};

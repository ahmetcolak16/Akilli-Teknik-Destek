// Komut paleti: Ctrl+K ile sayfa, işlem, arıza ve cihaz arama.
import {$, $$, state, esc, request, matches, mark, status, tag, deviceIcon} from './core.js';
import {icon} from './icons.js';
import {dialog, showDialog, closeDialog} from './layers.js';
import {navigate} from './router.js';

let items = [], active = 0;
export async function openPalette(pages, act) {
  if (dialog.open) return;
  showDialog(`<div class="palette-box"><h2 id="dialog-title" class="sr-only">Ara</h2><div class="palette-head">${icon('ara', 20)}<input class="palette-input" type="search" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"
      placeholder="Arıza, cihaz veya sayfa arayın" aria-label="Ara" autocomplete="off"><kbd>Esc</kbd></div><div id="palette-list" role="listbox" aria-label="Sonuçlar"></div></div>`, {focus: 'input', kind: 'palette'});
  const input = $('.palette-input'), list = $('#palette-list');
  let tickets = state.tickets, devices = [];
  const light = (index, scroll = true) => {
    const options = $$('[role=option]', list);
    if (!options.length) return input.removeAttribute('aria-activedescendant');
    active = (index + options.length) % options.length;
    options.forEach((option, i) => { option.classList.toggle('active', i === active); option.setAttribute('aria-selected', i === active); });
    input.setAttribute('aria-activedescendant', options[active].id);
    if (scroll) options[active].scrollIntoView({block: 'nearest'});
  };
  const paint = () => {
    const q = input.value.trim(), groups = [
      ['Arızalar', tickets.filter(t => q ? matches(q, '#' + t.ariza_id, t.baslik, t.envanter_no, t.cihaz_adi, t.konum) : t.durum !== 'cozuldu').slice(0, q ? 7 : 4).map(t =>
        [`<span class="no">#${t.ariza_id}</span><span class="grow">${mark(t.baslik, q)}<small>${esc(t.cihaz_adi)}, ${esc(t.konum)}</small></span>${status(t.durum)}`, () => navigate('ariza/' + t.ariza_id)])],
      ['Cihazlar', q ? devices.filter(d => matches(q, d.envanter_no, d.cihaz_adi, d.tur, d.konum)).slice(0, 5).map(d =>
        [`${deviceIcon(d.tur)}<span class="grow">${mark(d.cihaz_adi, q)}<small>${esc(d.konum)}</small></span>${tag(d.envanter_no)}`, () => navigate('ariza?ara=' + encodeURIComponent(d.envanter_no))]) : []],
      ['İşlemler', [['ekle', 'Arıza bildir', act], ...pages.map(([page, name]) => [page, name, () => navigate(page)])].filter(([, name]) => !q || matches(q, name)).map(([kind, name, run]) =>
        [`<span class="device-icon">${icon(kind)}</span><span class="grow">${mark(name, q)}</span>`, run])]
    ].filter(([, rows]) => rows.length);
    items = groups.flatMap(([, rows]) => rows.map(([, run]) => run));
    let n = 0;
    list.innerHTML = groups.map(([title, rows]) => `<div role="group" aria-label="${title}"><p aria-hidden="true">${title}</p>${rows.map(([html]) => `<div role="option" id="palette-${n++}">${html}</div>`).join('')}</div>`).join('')
      || `<p class="none">“${esc(q)}” için sonuç yok.</p>`;
    light(0);
  };
  const run = () => { const work = items[active]; if (work) { closeDialog(); work(); } };
  input.addEventListener('input', paint);
  input.addEventListener('keydown', event => {
    const step = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (step) { event.preventDefault(); light(active + step); }
    if (event.key === 'Enter') { event.preventDefault(); run(); }
  });
  const at = event => $$('[role=option]', list).indexOf(event.target.closest('[role=option]'));
  list.addEventListener('pointermove', event => { const i = at(event); if (i >= 0 && i !== active) light(i, false); });
  list.addEventListener('click', event => { const i = at(event); if (i >= 0) { light(i, false); run(); } });
  paint();
  try { [tickets, devices] = await Promise.all([request('ariza'), request('cihaz')]); if (input.isConnected) paint(); } catch { /* elde olan kayıtlarla sürer */ }
}

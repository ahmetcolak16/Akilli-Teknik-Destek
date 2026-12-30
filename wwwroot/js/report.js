// Raporlar: sayılar sunucunun rapor ucundan, dağılımlar aynı filtreyle gelen arıza listesinden okunur.
import {$, $$, state, esc, request, number, duration, person, tag, deviceIcon} from './core.js';
import {empty} from './line.js';
import {filterBar, fetchTickets, loadStaff} from './tickets.js';
import {technicianColors, pieChart, bindPie, openings} from './charts.js';

export async function reportPage(main, {params}, current) {
  const {ara, ...filter} = params, [loaded] = await Promise.all([load(filter), loadStaff()]);
  if (!current()) return;
  main.innerHTML = `<header class="page-head"><h1 tabindex="-1">Raporlar</h1></header>${filterBar(filter, {search: false})}<div id="results"></div>`;
  paint($('#results'), ...loaded, filter);
}
async function load(filter) {
  const text = new URLSearchParams(filter).toString();
  const [data, tickets, devices] = await Promise.all([request('yonetim/rapor' + (text && '?' + text)), fetchTickets(filter), request('cihaz')]);
  state.devices = devices;
  return [data, tickets];
}
export async function updateReport({params}, current) {
  const results = $('#results'), {ara, ...filter} = params;
  results.setAttribute('aria-busy', 'true');
  try {
    const loaded = await load(filter);
    if (!current()) return;
    const count = Object.keys(filter).length;
    $('.reset').hidden = !count;
    Object.assign($('.count'), {hidden: !count, textContent: count});
    paint(results, ...loaded, filter);
    $('#live').textContent = 'Rapor güncellendi.';
  } finally { results.removeAttribute('aria-busy'); }
}
function paint(results, data, tickets, filter) {
  const total = data.tamamlanan + data.bekleyen, average = data.ortalama_dakika, share = total ? data.tamamlanan/total : 0;
  const colors = technicianColors(state.technicians), active = new Set(state.technicians.filter(t => t.aktif_mi).map(t => t.teknisyen_id));
  const devices = Object.values(Object.groupBy(tickets, t => t.cihaz_id)).map(rows => ({...rows[0], count: rows.length, open: rows.filter(t => t.durum !== 'cozuldu').length}))
    .sort((a, b) => b.count - a.count || b.open - a.open).slice(0, 6);
  const most = Math.max(1, ...data.yukler.map(t => t.adet));
  results.innerHTML = `<section class="figures" aria-label="Arıza özeti">
      <div class="figure-main"><p><b>${total ? `%${Math.round(share*100)}` : '–'}</b><span>${total ? `${number(total)} arızanın ${number(data.tamamlanan)} tanesi çözüldü` : 'Bu ölçütlerde arıza yok'}</span></p>
        <div class="run" style="--share:${share}" aria-hidden="true"><i></i></div></div>
      <dl><div class="cozuldu"><dt>Tamamlanan</dt><dd>${number(data.tamamlanan)}</dd></div><div class="acik"><dt>Bekleyen</dt><dd>${number(data.bekleyen)}</dd></div>
        <div><dt>Ortalama çözüm süresi</dt><dd class="${average == null ? 'none' : ''}">${average == null ? 'Henüz çözüm yok' : duration(average)}</dd></div></dl></section>
    <section class="panel load-panel" aria-labelledby="load-title"><h2 id="load-title">Teknisyen iş yükü</h2>
      ${data.yukler.length ? `<div class="load-split"><table class="workload"><thead class="sr-only"><tr><th>Teknisyen</th><th>Açık görev</th></tr></thead><tbody>${data.yukler.map(t =>
        `<tr ${t.adet ? `data-tech="${t.teknisyen_id}"` : ''} style="--tint:${colors.get(t.teknisyen_id)?.[0]}"><td>${person(t.ad_soyad, active.has(t.teknisyen_id) ? '' : 'Pasif')}</td>
        <td><div class="units"><span class="bar" aria-hidden="true" style="--n:${t.adet};--most:${most}"><i></i></span><span class="value ${t.adet ? '' : 'muted'}">${t.adet ? `<b>${number(t.adet)}</b> görev` : 'Boşta'}</span></div></td></tr>`).join('')}</tbody></table>${pieChart(data.yukler, colors)}</div>`
      : empty('yok', 'Bu ölçütlere uygun teknisyen yok.')}</section>
    ${tickets.length ? `<div class="twin"><section class="panel" aria-labelledby="open-title"><h2 id="open-title">Açılan arızalar</h2>${openings(tickets, filter)}</section>
      <section class="panel" aria-labelledby="device-title"><h2 id="device-title">En çok arıza bildirilen cihazlar</h2><ol class="ranking">${devices.map(d =>
        `<li><a href="#ariza?ara=${encodeURIComponent(d.envanter_no)}">${deviceIcon(state.devices.find(x => x.cihaz_id === d.cihaz_id)?.tur)}<span class="rank-name"><b>${esc(d.cihaz_adi)}</b><small>${tag(d.envanter_no)} ${esc(d.konum)}</small></span>
        <span class="rank-value"><b>${number(d.count)}</b><small>${d.open ? `${number(d.open)} süren` : 'Tümü çözüldü'}</small></span></a></li>`).join('')}</ol></section></div>` : ''}`;
  if (data.yukler.length) bindPie($('.load-panel'), data.yukler, colors);
}

// Tasarımın omurgası: arızaların üç istasyondan geçtiği hat.
import {$, $$, esc, number, statusNames, statusOrder, avatar, day, clock, duration, minutesBetween, ago} from './core.js';
import {icon} from './icons.js';

/* Liste üstündeki hat: her boncuk gerçek bir arızadır ve bulunduğu istasyonun ardında durur.
   Boncukta görevli teknisyen görünür; görevlisi olmayan boş kalır. Sayılar aynı zamanda durum filtresidir. */
export function overview(tickets, active) {
  return `<section class="flow" aria-label="Durumlara göre arızalar">${statusOrder.map(key => {
    const rows = tickets.filter(t => t.durum === key);
    return `<div class="leg ${key} ${rows.length ? '' : 'vacant'} ${active && active !== key ? 'dim' : ''}">
      <button type="button" class="leg-head" data-act="leg" data-status="${key}" aria-pressed="${active === key}"><b>${number(rows.length)}</b><span>${statusNames[key]}</span></button>
      <div class="leg-line" aria-hidden="true"><i class="station"></i>${rows.slice(0, 60).map(t =>
        `<a class="bead" tabindex="-1" href="#ariza/${t.ariza_id}" data-tip="${esc(`#${t.ariza_id} ${t.baslik}\n${t.teknisyen || 'Atanmadı'} · ${ago(t.acilis_zamani)}`)}">${t.teknisyen ? avatar(t.teknisyen) : '<span class="avatar hollow">?</span>'}</a>`).join('')}<span class="more"></span></div>
    </div>`;
  }).join('')}</section>`;
}
// Sığmayan boncuklar sayıya dönüşür.
export function fitBeads(flow) {
  for (const line of $$('.leg-line', flow)) {
    const beads = $$('.bead', line), total = Number($('b', line.parentElement).textContent.replace(/\D/g, ''));
    const room = line.clientWidth - 26, step = 20;
    const all = beads.length*step + 6 <= room && beads.length === total;
    const count = all ? beads.length : Math.max(0, Math.floor((room - 44)/step));
    beads.forEach((bead, i) => { bead.hidden = i >= count; });
    $('.more', line).textContent = count && count < total ? `+${number(total - count)}` : '';
  }
}

/* Arıza detayındaki hat: geçilen istasyonların zamanı ve aralarında geçen süre. Yönetici bir istasyona
   basınca hat oraya kadar taslak olarak uzar; değişiklik onaylanınca kaydedilir. */
export function track(ticket, history, editable) {
  const at = statusOrder.indexOf(ticket.durum);
  const reached = key => history.find(g => g.yeni_durum === key)?.islem_zamani;
  const times = {acik: reached('acik') || ticket.acilis_zamani, inceleniyor: reached('inceleniyor'), cozuldu: ticket.cozum_zamani};
  // Yeniden açılan kayıtta eski incelemenin zamanı bu tura ait değildir.
  if (times.inceleniyor && times.inceleniyor < times.acik) times.inceleniyor = undefined;
  return `<ol class="track" style="--at:${at}">${statusOrder.map((key, i) => {
    const place = i < at ? 'done' : i === at ? 'now' : 'next', time = place === 'next' ? '' : times[key];
    const until = i < at ? statusOrder.slice(i + 1, at + 1).map(k => times[k]).find(Boolean) : place === 'now' && key !== 'cozuldu' ? Date.now() : null;
    const span = time && until ? `<span class="span">${duration(minutesBetween(time, until), true)}${place === 'now' ? ' oldu' : ''}</span>` : '';
    const body = `<i class="station">${place === 'done' || (place === 'now' && key === 'cozuldu') ? icon('onay', 16) : ''}</i><strong>${statusNames[key]}</strong>
      <small>${time ? `${day(time)}, ${clock(time)}` : place === 'done' ? 'Atlandı' : place === 'now' ? '' : editable ? 'Buraya taşı' : 'Bekliyor'}</small>`;
    return `<li class="${place} ${key} ${place === 'done' && !times[key] ? 'skipped' : ''}" ${place === 'now' ? 'aria-current="step"' : ''}>
      ${editable && i !== at ? `<button type="button" class="stop-button" data-act="plan" data-status="${key}" aria-label="${statusNames[key]} durumuna taşı">${body}</button>` : `<div class="stop-button">${body}</div>`}${span}</li>`;
  }).join('')}</ol>`;
}

/* Boş durumlar için küçük hat çizimleri. */
const doodles = {
  // Kayıt yok: hat açık, istasyon bekliyor.
  bos: '<path class="d-line" d="M8 60h52l22-22h56l22 22h52"/><circle class="d-stop big" cx="110" cy="38" r="13"/><circle class="d-stop" cx="34" cy="60" r="7"/><circle class="d-stop" cx="186" cy="60" r="7"/>',
  // Sonuç yok: hat kopuk, iki uç birbirini bulamıyor.
  yok: '<path class="d-line" d="M8 60h48l20-20h16"/><path class="d-line" d="M212 60h-48l-20-20h-16"/><path class="d-gap" d="M98 24l4 7M110 19v9M122 24l-4 7"/><circle class="d-stop" cx="34" cy="60" r="7"/><circle class="d-stop" cx="186" cy="60" r="7"/><circle class="d-stop big" cx="92" cy="40" r="8"/><circle class="d-stop big" cx="128" cy="40" r="8"/>',
  hata: '<path class="d-line" d="M8 60h52l22-22h14"/><path class="d-line faint" d="M124 38h14l22 22h52"/><circle class="d-stop" cx="34" cy="60" r="7"/><path class="d-cross" d="M101 29l18 18M119 29l-18 18"/>'
};
export const empty = (kind, text, action = '') => `<div class="empty"><svg width="220" height="78" viewBox="0 0 220 78" fill="none" aria-hidden="true">${doodles[kind]}</svg><p>${text}</p>${action}</div>`;

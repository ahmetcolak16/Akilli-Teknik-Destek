// Üstte açılan her şey: seçim listeleri, tarih paneli, çekmece, onay penceresi ve bildirim.
import {$, $$, esc, fold, matches, tag, deviceIcon, priorityNames} from './core.js';
import {icon} from './icons.js';

export const dialog = $('#dialog');
const notice = $('#notice');

/* Bildirim ----------------------------------------------------------------- */
let noticeTimer;
export function notify(text, type = 'error') {
  const inline = dialog.open && $('.form-error', dialog);
  if (inline && type === 'error') { inline.textContent = text; inline.scrollIntoView({block: 'nearest'}); return; }
  clearTimeout(noticeTimer);
  notice.hidden = true;
  notice.className = type;
  notice.innerHTML = `${icon(type === 'error' ? 'uyari' : 'onay')}<span>${esc(text)}</span>`;
  void notice.offsetWidth;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, type === 'error' ? 6000 : 3400);
}

/* Alanlar ------------------------------------------------------------------ */
let serial = 0;
export function field(label, name, value = '', {type = 'text', required = true, hint = '', max = 160} = {}) {
  const rules = type === 'password' ? 'minlength="8" maxlength="128" autocomplete="new-password"' : `maxlength="${max}" autocomplete="off"`;
  return `<label class="field"><span>${label}</span><input type="${type}" name="${name}" value="${esc(value)}" ${required ? 'required' : ''} ${rules}>
    ${hint ? `<small>${hint}</small>` : ''}</label>`;
}
// Değeri gizli yerel <select> taşır (FormData ve doğrulama için); görünen kutu ve liste ortak bileşendir.
export function select(label, name, items, selected, empty = '') {
  const id = `pick-${name}-${++serial}`;
  const options = [...(empty ? [['', empty]] : []), ...Object.entries(items)];
  const [value, text] = options.find(([key]) => key === String(selected ?? '')) || options[0] || ['', ''];
  return `<div class="field pick pick-${name}"><label id="${id}-label" for="${id}">${label}</label>
    <button type="button" id="${id}" class="pick-button ${value ? '' : 'blank'}" role="combobox" aria-haspopup="listbox"
      aria-expanded="false" aria-labelledby="${id}-label" title="${esc(text)}"><span class="pick-value">${esc(text)}</span>${icon('ac', 16)}</button>
    <select name="${name}" hidden ${empty ? '' : 'required'}>${options.map(([key, option]) =>
      `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select></div>`;
}
// Serbest metin kabul eden, kayıtlı değerleri öneren alan.
export function suggest(label, name, value, known) {
  const id = `suggest-${name}-${++serial}`;
  const values = [...new Map(known.map(v => String(v ?? '').trim()).filter(Boolean).map(v => [v.toLocaleLowerCase('tr-TR'), v])).values()];
  return `<div class="field"><label for="${id}">${label}</label><div class="combo">
    <input type="text" id="${id}" name="${name}" value="${esc(value)}" data-known="${esc(JSON.stringify(values.sort((a, b) => a.localeCompare(b, 'tr'))))}"
      required maxlength="160" autocomplete="off" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false">${icon('ac', 16)}</div></div>`;
}
// Cihaz envanter numarası, ad veya konum yazılarak bulunur; form değeri gizli alandaki kimliktir.
let deviceList = [];
const deviceText = d => `${d.envanter_no} · ${d.cihaz_adi}`;
export function devicePick(devices, selected) {
  deviceList = devices;
  const id = `device-${++serial}`, current = devices.find(d => d.cihaz_id === selected);
  return `<div class="field device-field"><label for="${id}">Cihaz</label><div class="combo">
    <input type="text" id="${id}" class="device-input" value="${current ? esc(deviceText(current)) : ''}" placeholder="Envanter no, ad veya konum yazın" required autocomplete="off"
      role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false">${icon('ac', 16)}</div>
    <input type="hidden" name="cihaz" value="${current?.cihaz_id ?? ''}"></div>`;
}
function setDevice(input, device) {
  const hidden = input.closest('.field').querySelector('[name=cihaz]');
  hidden.value = device?.cihaz_id ?? '';
  if (device) input.value = deviceText(device);
  input.setCustomValidity(device || !input.value ? '' : 'Listeden bir cihaz seçin.');
  input.dispatchEvent(new CustomEvent('devicechange', {bubbles: true, detail: device}));
}

/* Doğrulama ---------------------------------------------------------------- */
// Tarayıcı balonları yerine alanın altında Türkçe ileti gösterilir.
export function showValidity(input) {
  const holder = input.closest('.field');
  if (!holder) return;
  const {valid, valueMissing, tooShort, typeMismatch, badInput, customError} = input.validity;
  const control = visibleControl(input);
  let message = $('.field-error', holder);
  for (const element of new Set([input, control])) element.setAttribute('aria-invalid', String(!valid));
  if (valid) { message?.remove(); control.removeAttribute('aria-errormessage'); return; }
  if (!message) {
    message = document.createElement('small');
    message.className = 'field-error';
    message.id = `error-${++serial}`;
    holder.append(message);
    control.setAttribute('aria-errormessage', message.id);
  }
  message.textContent = valueMissing ? (input.matches('select,.device-input') ? 'Bir seçim yapın.' : 'Bu alanı doldurun.')
    : customError ? input.validationMessage : badInput ? 'Geçerli bir tarih girin.'
    : tooShort ? `En az ${input.minLength} karakter girin.`
    : typeMismatch ? 'Geçerli bir e-posta adresi girin.' : 'Bu alanı kontrol edin.';
}
const visibleControl = input => input.tagName === 'SELECT' ? $('.pick-button', input.parentElement) : input;
document.addEventListener('invalid', event => {
  event.preventDefault();
  const input = event.target;
  showValidity(input);
  if (input !== input.form.querySelector('input:invalid,select:invalid,textarea:invalid')) return;
  visibleControl(input).focus();
}, true);
document.addEventListener('input', event => {
  if (event.target.getAttribute?.('aria-invalid') === 'true') showValidity(event.target);
});

/* Açık katman: seçim listesi, öneri listesi veya tarih paneli. Aynı anda yalnızca biri açıktır.
   Popover üst katmanda durduğu için pencere ve kaydırma alanları listeyi kırpmaz.
   Katmanı yalnızca tıklama, yazma veya ok tuşu açar. Odaklanmak tek başına açmaz: odak, kapanan listeden,
   etiketten veya form doğrulamasından da geri gelir ve listeyi istenmeden yeniden açardı. */
let layer = null, typed = '', typedAt = 0;
export const openTrigger = () => layer?.trigger;

function placeLayer(moved) {
  if (!layer) return;
  const {panel, anchor, minWidth = 0, maxHeight = 320, end = false} = layer;
  const page = document.documentElement, view = window.visualViewport;
  const top = view?.offsetTop ?? 0, bottom = top + (view?.height ?? page.clientHeight);
  const box = anchor.getBoundingClientRect();
  // Kaydırma tetikleyiciyi görünümden çıkardıysa liste boşlukta kalmasın.
  if (moved && (box.bottom < top || box.top > bottom)) return closeLayer();
  const width = Math.max(box.width, Math.min(minWidth, page.clientWidth - 16));
  const left = end ? box.right - width : box.left;
  panel.style.width = width + 'px';
  panel.style.left = (width > box.width ? Math.max(8, Math.min(left, page.clientWidth - width - 8)) : box.left) + 'px';
  const body = $('.menu-list:not([hidden])', panel) || panel;
  const natural = Math.min(maxHeight, body.scrollHeight + panel.offsetHeight - body.clientHeight);
  const below = bottom - box.bottom - 12, above = box.top - top - 12;
  // Liste aşağı açılır, sığmazsa kendi içinde kayar; yukarı yalnızca altta birkaç satırlık yer bile yoksa döner.
  const up = below < Math.min(natural, 148) && above > below;
  panel.classList.toggle('up', up);
  panel.style.maxHeight = Math.min(maxHeight, Math.max(96, up ? above : below)) + 'px';
  panel.style.top = up ? 'auto' : box.bottom + 5 + 'px';
  panel.style.bottom = up ? page.clientHeight - box.top + 5 + 'px' : 'auto';
}
export function openLayer(next) {
  closeLayer();
  layer = next;
  layer.anchor.scrollIntoView({block: 'nearest'});
  layer.trigger.setAttribute('aria-expanded', 'true');
  layer.panel.showPopover();
  placeLayer();
}
export function closeLayer() {
  if (!layer) return;
  const {panel, trigger, list} = layer;
  layer = null;
  trigger.setAttribute('aria-expanded', 'false');
  if (panel.isConnected) panel.hidePopover();
  if (!list) return;
  trigger.removeAttribute('aria-controls');
  trigger.removeAttribute('aria-activedescendant');
  // Kapanış geçişi bitince (ya da pencereyle birlikte iptal edilince) öğe belgeden kalkar.
  Promise.allSettled(panel.getAnimations().map(animation => animation.finished)).then(() => panel.remove());
}

function createMenu(trigger) {
  const panel = document.createElement('div');
  panel.className = 'menu';
  panel.setAttribute('popover', 'manual');
  panel.innerHTML = `<div class="menu-list" role="listbox" id="menu-${++serial}"></div><p class="menu-note" role="status"></p>`;
  panel.firstElementChild.setAttribute('aria-label', trigger.labels?.[0]?.textContent || trigger.getAttribute('aria-label') || 'Seçenekler');
  // Odak tetikleyicide kalır; etkin satır aria-activedescendant ile bildirilir.
  panel.addEventListener('mousedown', event => event.preventDefault());
  const indexOf = event => layer?.panel === panel ? [...layer.list.children].indexOf(event.target.closest('.menu-item')) : -1;
  panel.addEventListener('pointermove', event => {
    const index = indexOf(event);
    if (index >= 0 && index !== layer.active) activate(index, false);
  });
  panel.addEventListener('click', event => {
    const index = indexOf(event);
    if (index < 0) return;
    activate(index, false);
    commit();
  });
  // Açık bir <dialog> dışındaki her şey etkisiz olduğundan liste pencerenin içine eklenir.
  (trigger.closest('dialog') || document.body).append(panel);
  return panel;
}
// items: [değer, düz metin, isteğe bağlı zengin gösterim]
function showMenu(trigger, items, selected, choose, {note = '', ...options} = {}) {
  const fresh = layer?.trigger !== trigger;
  const panel = fresh ? createMenu(trigger) : layer.panel;
  const list = panel.firstElementChild;
  list.innerHTML = items.map(([value, text, html], i) =>
    `<div class="menu-item" role="option" id="${list.id}-${i}" data-value="${esc(value)}" aria-selected="${value === selected}"><span class="menu-text">${html || esc(text)}</span>${icon('onay', 16)}</div>`).join('');
  list.hidden = !items.length;
  panel.lastElementChild.textContent = note;
  if (fresh) {
    openLayer({trigger, panel, list, anchor: trigger.closest('.filters>.field') || trigger, ...options});
    trigger.setAttribute('aria-controls', list.id);
  }
  Object.assign(layer, {choose, active: -1, keyed: false});
  trigger.removeAttribute('aria-activedescendant');
  placeLayer();
}
function activate(index, keyed = true) {
  const {list, trigger} = layer, options = list.children;
  if (!options.length) return;
  index = Math.max(0, Math.min(index, options.length - 1));
  options[layer.active]?.classList.remove('active');
  const option = options[index];
  option.classList.add('active');
  trigger.setAttribute('aria-activedescendant', option.id);
  Object.assign(layer, {active: index, keyed});
  if (!keyed) return;
  const end = option.offsetTop + option.offsetHeight + 5;
  if (option.offsetTop - 5 < list.scrollTop) list.scrollTop = option.offsetTop - 5;
  else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
}
function commit() {
  const {choose, list, active, trigger} = layer;
  const {value} = list.children[active].dataset;
  closeLayer();
  trigger.focus({preventScroll: true});
  choose(value);
}

/* Listelerin içeriği ------------------------------------------------------- */
// Ekranlar kendi hızlı işlem listelerini buraya kaydeder: data-menu adı -> {items, selected, choose, note}
export const menus = {};
const isTyping = element => element.matches?.('input[role="combobox"]:not(.palette-input)');

function openFor(trigger, narrow = false) {
  if (trigger.dataset.menu) {
    const {items, selected, choose, note} = menus[trigger.dataset.menu](trigger);
    showMenu(trigger, items, selected, choose, {note, minWidth: Number(trigger.dataset.width) || 220, maxHeight: 420});
    const at = items.findIndex(([value]) => value === selected);
    if (at >= 0) activate(at);
    return;
  }
  if (trigger.matches('.device-input')) return openDevices(trigger, narrow);
  if (isTyping(trigger)) {
    const known = JSON.parse(trigger.dataset.known), current = trigger.value.trim();
    if (!known.length) return;
    const found = narrow ? known.filter(value => fold(value).includes(fold(current))) : known;
    return showMenu(trigger, found.map(value => [value, value]), current, value => {
      trigger.value = value;
      trigger.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertReplacementText'}));
    }, {note: found.length ? '' : 'Listede yok. Yeni değer olarak kaydedilir.', maxHeight: 200});
  }
  const control = $('select', trigger.parentElement);
  showMenu(trigger, [...control.options].map(option => [option.value, option.text]), control.value, value => {
    if (control.value === value) return;
    control.value = value;
    for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, {bubbles: true}));
  }, {maxHeight: dialog.contains(trigger) ? 232 : 320});
  activate(control.selectedIndex);
}
function openDevices(input, narrow) {
  const found = narrow ? deviceList.filter(d => matches(input.value, d.envanter_no, d.cihaz_adi, d.tur, d.konum)) : deviceList;
  const chosen = input.closest('.field').querySelector('[name=cihaz]').value;
  showMenu(input, found.map(d => [String(d.cihaz_id), deviceText(d),
    `<span class="device-option">${deviceIcon(d.tur)}<span><b>${esc(d.cihaz_adi)}</b><small>${tag(d.envanter_no)} ${esc(d.konum)}</small></span></span>`]), chosen, value => {
    setDevice(input, deviceList.find(d => String(d.cihaz_id) === value));
  }, {note: found.length ? '' : 'Eşleşen cihaz yok.', maxHeight: 300});
  const at = found.findIndex(d => String(d.cihaz_id) === chosen);
  if (at >= 0) activate(at); else if (narrow && found.length) activate(0);
}
document.addEventListener('change', event => {
  if (!event.target.matches?.('.pick select')) return;
  const button = $('.pick-button', event.target.parentElement);
  const text = event.target.selectedOptions[0]?.text ?? '';
  $('.pick-value', button).textContent = button.title = text;
  button.classList.toggle('blank', !event.target.value);
});
document.addEventListener('input', event => {
  const input = event.target;
  if (!isTyping(input) || event.inputType === 'insertReplacementText') return;
  if (input.matches('.device-input')) setDevice(input, null);
  openFor(input, true);
});

/* Açma, kapama ve klavye --------------------------------------------------- */
// Etiket, yerel seçim kutularındaki gibi yalnızca odak verir. Tarayıcının etiketten denetime
// ilettiği ikinci tıklama engellenmezse az önce kapanan liste yeniden açılır.
document.addEventListener('click', event => {
  const control = event.target.closest('label')?.control;
  if (!control?.matches('[role="combobox"]') || control.contains(event.target)) return;
  event.preventDefault();
  control.focus({preventScroll: true});
});
document.addEventListener('click', event => {
  const trigger = event.target.closest('[role="combobox"]:not(.palette-input)');
  if (!trigger) return;
  if (layer?.trigger === trigger) return closeLayer();
  trigger.focus({preventScroll: true});
  openFor(trigger);
});
// Görünen kutunun ve listenin dışındaki ilk basış katmanı kapatır; aynı tıklama altındaki düğmeye de ulaşır.
document.addEventListener('pointerdown', event => {
  if (layer && !layer.panel.contains(event.target) && !layer.anchor.contains(event.target)) closeLayer();
}, true);
document.addEventListener('focusout', event => {
  const next = event.relatedTarget;
  if (layer && next && next !== layer.trigger && !layer.panel.contains(next)) closeLayer();
});
document.addEventListener('scroll', event => { if (layer && !layer.panel.contains(event.target)) placeLayer(event); }, true);
window.addEventListener('resize', placeLayer);
window.visualViewport?.addEventListener('resize', placeLayer);

// Yazılan harflerle başlayan seçeneğe, yoksa içindeki bir kelimeye gider.
function typeAhead(key) {
  const now = Date.now();
  typed = now - typedAt > 700 ? fold(key) : typed + fold(key);
  typedAt = now;
  const texts = [...layer.list.children].map(option => fold(option.textContent.trim()));
  const from = typed.length === 1 ? layer.active + 1 : Math.max(0, layer.active);
  const order = texts.map((_, i) => (from + i) % texts.length);
  const found = order.find(i => texts[i].startsWith(typed)) ?? order.find(i => texts[i].includes(' ' + typed));
  if (found !== undefined) activate(found);
}
document.addEventListener('keydown', event => {
  const {key} = event;
  if (key === 'Escape' && layer) {
    // Yalnızca listeyi kapatır; arkasındaki pencere açık kalır.
    event.preventDefault();
    const {trigger} = layer;
    closeLayer();
    trigger.focus({preventScroll: true});
    return;
  }
  const trigger = event.target.closest?.('[role="combobox"]:not(.palette-input)');
  if (!trigger || event.isComposing || event.ctrlKey || event.metaKey) return;
  const typing = isTyping(trigger), open = layer?.trigger === trigger;
  const step = {ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8}[key];
  const typingAhead = !typing && key.length === 1 && (key !== ' ' || (open && typed && Date.now() - typedAt < 700));
  if (key === 'Tab') {
    if (open && layer.keyed && layer.active >= 0 && !trigger.dataset.menu) commit();
    else if (open) closeLayer();
  } else if (typingAhead) {
    event.preventDefault();
    if (!open) openFor(trigger);
    typeAhead(key);
  } else if (step || (!typing && ['Home', 'End', 'Enter', ' '].includes(key))) {
    event.preventDefault();
    if (!open) {
      openFor(trigger);
      if (!layer) return;
      if (typing && layer.active < 0) activate(step > 0 ? 0 : Infinity);
      if (key === 'Home') activate(0);
      if (key === 'End') activate(Infinity);
    } else if (step) activate(layer.active < 0 && step < 0 ? Infinity : layer.active + step);
    else if (key === 'Home') activate(0);
    else if (key === 'End') activate(Infinity);
    else if (layer.active >= 0) commit();
  } else if (key === 'Enter' && open) {
    // Öneri işaretliyse seçilir; değilse yazılan değerle form gönderilir.
    if (layer.active < 0) return closeLayer();
    event.preventDefault();
    commit();
  }
});
// Boşluk tuşu keydown'da işlendi; bırakılınca düğme ikinci kez tıklanmasın.
document.addEventListener('keyup', event => {
  if (event.key === ' ' && event.target.matches?.('button[role="combobox"]')) event.preventDefault();
});

/* Tarih aralığı ------------------------------------------------------------ */
// Seçilen aralığın kısa yazımı: "5 – 12 Oca 2026", "5 Oca 2026 ve sonrası".
export function rangeText(first, last) {
  if (!first && !last) return 'Tümü';
  const write = (value, parts) => new Date(value + 'T00:00Z').toLocaleDateString('tr-TR', {...parts, timeZone: 'UTC'});
  const full = {day: 'numeric', month: 'short', year: 'numeric'};
  if (!last) return write(first, full) + ' ve sonrası';
  if (!first) return write(last, full) + ' ve öncesi';
  if (first === last) return write(first, full);
  const start = first.slice(0, 7) === last.slice(0, 7) ? {day: 'numeric'} : first.slice(0, 4) === last.slice(0, 4) ? {day: 'numeric', month: 'short'} : full;
  return `${write(first, start)} – ${write(last, full)}`;
}
export function dateRange({ilk = '', son = ''}) {
  const input = (name, label, value) => `<label class="field"><span>${label}</span><input type="date" name="${name}" value="${esc(value)}" max="9999-12-31"></label>`;
  return `<div class="field range"><span id="range-label">Tarih<span class="sr-only"> aralığı</span></span>
    <button type="button" class="pick-button range-button ${ilk || son ? '' : 'blank'}" data-act="range"
      aria-haspopup="dialog" aria-expanded="false" aria-controls="range-panel" aria-labelledby="range-label range-value">
      <span class="pick-value" id="range-value">${rangeText(ilk, son)}</span>${icon('takvim', 16)}</button>
    <div id="range-panel" class="menu" popover="manual" role="dialog" aria-label="Açılış tarihi aralığı">
      <div class="presets">${[['0', 'Bugün'], ['6', 'Son 7 gün'], ['29', 'Son 30 gün'], ['ay', 'Bu ay']].map(([key, text]) => `<button type="button" class="chip" data-act="preset" data-span="${key}">${text}</button>`).join('')}</div>
      <div class="pair">${input('ilk', 'Başlangıç', ilk)}${input('son', 'Bitiş', son)}</div>
      <div class="range-actions"><button type="button" class="ghost" data-act="range-clear">Temizle</button><button type="button" class="primary" data-act="range-apply">Uygula</button></div>
    </div></div>`;
}
export function toggleRange(button) {
  if (layer?.trigger === button) return closeLayer();
  openLayer({trigger: button, panel: $('#range-panel'), anchor: button.closest('.field'), minWidth: 384, maxHeight: 480});
  $('#range-panel button').focus({preventScroll: true});
}
export function checkRange(form) {
  const {ilk, son} = form.elements;
  // Yıl yazılırken oluşan geçici değerler (0002 gibi) hata sayılmaz.
  const reversed = ilk.value && son.value >= '1000' && ilk.value > son.value;
  son.setCustomValidity(reversed ? 'Bitiş tarihi başlangıçtan önce olamaz.' : '');
  if (reversed || son.getAttribute('aria-invalid') === 'true') showValidity(son);
  placeLayer();
  return ilk.checkValidity() && son.checkValidity();
}
export function syncRange(form) {
  const {ilk, son} = form.elements, button = $('.range-button', form);
  $('.pick-value', button).textContent = rangeText(ilk.value, son.value);
  button.classList.toggle('blank', !ilk.value && !son.value);
}
document.addEventListener('input', event => { if (event.target.closest?.('#range-panel')) checkRange(event.target.form); });

/* Pencereler --------------------------------------------------------------- */
export function closeDialog() { closeLayer(); dialog.close(); }
export function showDialog(html, {focus = '', kind = 'drawer', alert = false} = {}) {
  closeLayer();
  dialog.className = kind;
  dialog.innerHTML = html;
  dialog.setAttribute('role', alert ? 'alertdialog' : 'dialog');
  if (alert) dialog.setAttribute('aria-describedby', 'dialog-text'); else dialog.removeAttribute('aria-describedby');
  if (!dialog.open) dialog.showModal();
  (focus && $(focus, dialog) || dialog).focus();
}
// Kayıt formları sağdan açılan çekmecede durur; liste arkada görünür kalır.
export function drawer({title, fields, submit, action, done}) {
  dialog.action = action;
  dialog.done = done;
  showDialog(`<form id="editor" class="sheet" aria-labelledby="dialog-title">
    <header><h2 id="dialog-title">${title}</h2><button type="button" class="ghost icon-only" aria-label="Kapat" data-act="cancel">${icon('kapat')}</button></header>
    <div class="sheet-body">${fields}</div>
    <footer><p class="form-error" role="alert"></p><button class="secondary" type="button" data-act="cancel">Vazgeç</button><button type="submit" class="primary">${submit}</button></footer></form>`,
  {focus: '.sheet-body :is(input:not([type=hidden]),button,textarea)'});
}
export function confirmDelete({noun, name, facts, action}) {
  dialog.action = action;
  dialog.done = `${noun} silindi.`;
  showDialog(`<form id="editor" class="confirm" aria-labelledby="dialog-title">
    <span class="confirm-icon">${icon('sil', 22)}</span>
    <h2 id="dialog-title">${noun} silinsin mi?</h2>
    <div id="dialog-text"><div class="confirm-record"><strong>${esc(name)}</strong><span>${facts.map(fact => `<span>${fact}</span>`).join('')}</span></div>
      <p>Kayıt kalıcı olarak silinir. Bu işlem geri alınamaz.</p></div>
    <p class="form-error" role="alert"></p>
    <footer><button class="secondary" type="button" data-act="cancel">Vazgeç</button><button type="submit" class="danger">Kalıcı olarak sil</button></footer></form>`,
  {focus: 'footer .secondary', kind: 'modal', alert: true});
}
dialog.addEventListener('cancel', event => { if (layer) { event.preventDefault(); closeLayer(); } });
dialog.addEventListener('close', closeLayer);
// Arka plana basınca pencere kapanır; içeride başlayan metin seçimi dışarıda biterse kapanmaz.
let pressedBackdrop = false;
dialog.addEventListener('pointerdown', event => { pressedBackdrop = event.target === dialog && !layer; }, true);
dialog.addEventListener('click', event => {
  if (event.target !== dialog || !pressedBackdrop) return;
  const box = dialog.getBoundingClientRect();
  const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (!inside && !isDirty()) closeDialog();
});
// Doldurulmuş bir form yanlış tıklamayla kaybolmasın.
const isDirty = () => $$('input:not([type=hidden]),textarea', dialog).some(input => input.value !== input.defaultValue)
  || $$('select', dialog).some(control => [...control.options].some(option => option.selected !== option.defaultSelected));

// Kabuk: gezinme, sayfa çizimi ve olay dağıtımı.
import {$, $$, state, esc, request, avatar, roles, statusNames, dateKey} from './core.js';
import {icon, mark, brand} from './icons.js';
import {empty} from './line.js';
import {route, setParams, refresh, onRefresh} from './router.js';
import {dialog, notify, closeDialog, closeLayer, toggleRange, checkRange, syncRange} from './layers.js';
import {login, loginActions, submitLogin} from './login.js';
import {ticketList, updateList, searchList, sortBy, ticketDetail, ticketEditor, deleteTicket, plan, setProgress} from './tickets.js';
import {catalog, catalogPage, searchCatalog, sortCatalog, catalogEditor, deleteEntry} from './catalog.js';
import {reportPage, updateReport} from './report.js';
import {openPalette} from './palette.js';

const pages = () => state.user.yonetici
  ? [['ariza', 'Arızalar'], ['rapor', 'Raporlar'], ['cihaz', 'Cihazlar'], ['teknisyen', 'Teknisyenler'], ['kullanici', 'Kullanıcılar']] : [['ariza', 'Arızalarım']];

function shell() {
  if ($('.shell')) return;
  const {ad, yonetici} = state.user;
  $('#app').innerHTML = `<div class="shell ${yonetici ? '' : 'solo'}"><a class="skip" href="#main" data-act="skip">İçeriğe geç</a>
    <aside class="side"><a class="side-brand" href="#ariza" aria-label="Akıllı Teknik Destek, ana sayfa">${brand(34)}</a>
      <button type="button" class="find" data-act="palette" aria-label="Ara">${icon('ara', 17)}<span>Ara</span><kbd>Ctrl K</kbd></button>
      <nav class="nav" aria-label="Ana menü"><i class="train" aria-hidden="true"></i>${pages().map(([page, name]) => `<a href="#${page}" data-page="${page}">${icon(page, 20)}<span>${name}</span></a>`).join('')}</nav>
      <div class="account">${avatar(ad)}<span class="account-text"><b title="${esc(ad)}">${esc(ad)}</b><small>${roles[yonetici ? 'yonetici' : 'kullanici']}</small></span>
        <button type="button" class="ghost icon-only" data-act="logout" aria-label="Çıkış yap" title="Çıkış yap">${icon('cikis')}</button></div></aside>
    <main id="main" class="sheet-page" tabindex="-1"></main></div>`;
}
const skeleton = `<div class="skeleton" aria-hidden="true"><i class="s-title"></i><i class="s-flow"></i>${'<i></i>'.repeat(6)}</div>`;

let turn = 0, drawn = '';
async function render({keep = false} = {}) {
  const mine = ++turn, current = () => mine === turn, here = route(), main = (shell(), $('#main'));
  const key = here.page + '/' + (here.id || '');
  if (keep && key === drawn && here.page === 'ariza' && !here.id) return updateList(here, current);
  closeDialog();
  $('.nav').style.setProperty('--at', pages().findIndex(([page]) => page === here.page));
  for (const link of $$('.nav a')) link.dataset.page === here.page ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
  if (here.page === 'ariza' && !here.id) state.listQuery = location.hash.includes('?') ? '?' + location.hash.split('?')[1] : '';
  // Kısa beklemede titreme olmasın; iskelet yalnızca istek uzarsa görünür.
  const slow = keep ? 0 : setTimeout(() => { if (current()) main.innerHTML = skeleton; }, 260);
  main.setAttribute('aria-busy', 'true');
  main.classList.toggle('still', keep);
  try {
    // Yeni sayfa ekran dışında hazırlanır, eskisi hazır olana kadar yerinde kalır.
    if (here.id) await ticketDetail(main, here, current);
    else if (here.page === 'ariza') await ticketList(main, here, current);
    else if (here.page === 'rapor') await reportPage(main, here, current);
    else await catalogPage(main, here, current);
    if (!current()) return;
    const title = $('h1', main);
    document.title = `${title.textContent.trim().replace(/\s+/g, ' ')} · Akıllı Teknik Destek`;
    if (!keep) scrollTo(0, 0);
    if (drawn && (!keep || document.activeElement === document.body)) title.focus({preventScroll: true});
    drawn = key;
  } catch (error) {
    // Beklenmeyen bir kod hatasının teknik metni kullanıcıya gösterilmez.
    if (error instanceof TypeError) { console.error(error); error = new Error('Sayfa açılamadı.'); }
    if (current()) main.innerHTML = `<h1 class="sr-only" tabindex="-1">Hata</h1>${empty('hata', esc(error.message), '<button type="button" class="secondary" data-act="retry">Yeniden dene</button>')}`;
  } finally {
    clearTimeout(slow);
    if (current()) main.removeAttribute('aria-busy');
  }
}
onRefresh(() => render({keep: true}));

/* Filtre ve arama ---------------------------------------------------------- */
let applied = 0;
async function apply(changes) {
  setParams(changes);
  const here = route(), form = $('#filter'), mine = ++applied, seen = turn, current = () => mine === applied && seen === turn;
  if (here.page === 'ariza') state.listQuery = location.hash.includes('?') ? '?' + location.hash.split('?')[1] : '';
  for (const name of ['durum', 'oncelik', 'teknisyen']) {
    const control = form.elements[name];
    if (!control) continue;
    control.value = here.params[name] || '';
    $('.pick-value', control.parentElement).textContent = control.selectedOptions[0]?.text ?? 'Tümü';
    $('.pick-button', control.parentElement).classList.toggle('blank', !control.value);
  }
  if (form.elements.ilk) { form.elements.ilk.value = here.params.ilk || ''; form.elements.son.value = here.params.son || ''; syncRange(form); }
  if (form.elements.ara && document.activeElement !== form.elements.ara) form.elements.ara.value = here.params.ara || '';
  try {
    if (here.page === 'rapor') await updateReport(here, current);
    else if (here.page === 'ariza') await updateList(here, current);
    else searchCatalog(here.page, here.params);
  } catch (error) { if (current()) notify(error.message); }
}
document.addEventListener('change', event => { if (event.target.matches?.('#filter select')) apply({[event.target.name]: event.target.value}); });
document.addEventListener('input', event => {
  if (event.target.name !== 'ara' || event.target.form?.id !== 'filter') return;
  setParams({ara: event.target.value.trim()});
  const here = route();
  if (here.page === 'ariza') { state.listQuery = location.hash.includes('?') ? '?' + location.hash.split('?')[1] : ''; searchList(here.params); } else searchCatalog(here.page, here.params);
});
const applyRange = form => { if (!checkRange(form)) return; const {ilk, son} = form.elements; closeLayer(); $('.range-button').focus({preventScroll: true}); return apply({ilk: ilk.value, son: son.value}); };

/* Tıklamalar --------------------------------------------------------------- */
const actions = {
  ...loginActions,
  cancel: closeDialog,
  skip: () => $('h1')?.focus(),
  palette: () => openPalette(pages(), () => ticketEditor()),
  retry: () => state.user ? render() : start(),
  logout: async () => { await request('cikis', {}); location.replace('/'); },
  new: () => route().page === 'ariza' ? ticketEditor() : catalogEditor(route().page),
  edit: ({id}) => catalogEditor(route().page, Number(id)),
  delete: ({id}) => deleteEntry(route().page, Number(id)),
  'edit-ticket': () => ticketEditor(state.ticket),
  'delete-ticket': () => deleteTicket(),
  sort: ({key}) => catalog[route().page] ? sortCatalog(route().page, key, route().params) : sortBy(key, route().params),
  leg: ({status}) => apply({durum: route().params.durum === status ? '' : status}),
  reset: () => apply({durum: '', oncelik: '', teknisyen: '', ilk: '', son: '', ara: ''}),
  filters: (_, button) => { const open = button.getAttribute('aria-expanded') !== 'true'; button.setAttribute('aria-expanded', open); $('#filters').classList.toggle('open', open); },
  range: (_, button) => toggleRange(button),
  'range-clear': (_, button) => { const {ilk, son} = button.form.elements; ilk.value = son.value = ''; return applyRange(button.form); },
  'range-apply': (_, button) => applyRange(button.form),
  preset: ({span}, button) => {
    const {ilk, son} = button.form.elements, today = dateKey(Date.now());
    son.value = today;
    ilk.value = span === 'ay' ? today.slice(0, 8) + '01' : dateKey(Date.now() - Number(span)*86400000);
    return applyRange(button.form);
  },
  plan: ({status}) => plan(status),
  move: ({status}) => setProgress(state.ticket, status, state.ticket.oncelik),
  priority: ({value}) => value !== state.ticket.oncelik && setProgress(state.ticket, state.ticket.durum, value)
};
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-act]');
  if (!button) {
    // Tablo satırının boş yerine basmak kaydı açar; metin seçimi ve denetimler hariç.
    const line = event.target.closest('.tickets tbody tr');
    if (line && !event.target.closest('a,button,[popover]') && !getSelection().toString()) $('.row-link', line).click();
    if (event.target.closest('dialog a[href^="#"]')) closeDialog();
    return;
  }
  if (button.dataset.act === 'skip') event.preventDefault();
  // Hattaki istasyona yeniden basmak taslağı kaldırır.
  const planned = button.classList.contains('planned');
  try { await actions[button.dataset.act]?.(planned ? {status: ''} : button.dataset, button); } catch (error) { notify(error.message); }
});
document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target, button = event.submitter || $('[type=submit]', form);
  if (form.id === 'login') return submitLogin(form, button);
  if (form.id !== 'editor') return form.elements.ilk && document.activeElement?.closest('#range-panel') ? applyRange(form) : undefined;
  const values = Object.fromEntries(Object.entries(Object.fromEntries(new FormData(form))).map(([key, value]) => [key, key === 'password' ? value : value.trim()]));
  const blank = $$('input[required],textarea[required]', form).find(input => input.type !== 'password' && !input.value.trim());
  if (blank) { blank.value = ''; form.reportValidity(); return; }
  $('.form-error', form).textContent = '';
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    const before = location.hash;
    await dialog.action(values);
    closeDialog();
    // Yol değiştiyse sayfayı hashchange çizer.
    if (location.hash === before) await refresh();
    notify(dialog.done, 'done');
  } catch (error) { notify(error.message); } finally { button.disabled = false; button.removeAttribute('aria-busy'); }
});

/* Klavye ------------------------------------------------------------------- */
document.addEventListener('keydown', event => {
  if (!state.user?.ad) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); return actions.palette(); }
  const segment = event.target.closest?.('.segments [role=radio]'), step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
  if (segment && step) {
    event.preventDefault();
    const all = $$('[role=radio]', segment.parentElement);
    return all[(all.indexOf(segment) + step + all.length) % all.length].focus();
  }
  if (event.ctrlKey || event.metaKey || event.altKey || dialog.open || event.target.closest('input,textarea,[contenteditable],[role=combobox]')) return;
  if (event.key === '/' && $('#filter [name=ara]')) { event.preventDefault(); $('#filter [name=ara]').focus(); }
  const way = {j: 'sonraki', k: 'onceki'}[event.key];
  if (way) $(`.pager [data-step=${way}][href]`)?.click();
});

/* İpucu -------------------------------------------------------------------- */
const tip = document.createElement('div');
tip.className = 'tip';
tip.setAttribute('aria-hidden', 'true');
document.body.append(tip);
let tipFor = null;
document.addEventListener('pointerover', event => {
  const target = event.pointerType === 'touch' ? null : event.target.closest?.('[data-tip]');
  if (target === tipFor) return;
  tipFor = target;
  tip.classList.toggle('on', Boolean(target));
  if (!target) return;
  const [head, ...rest] = target.dataset.tip.split('\n'), box = target.getBoundingClientRect();
  tip.innerHTML = `<b>${esc(head)}</b>${rest.map(line => `<span>${esc(line)}</span>`).join('')}`;
  const left = Math.max(8, Math.min(box.left + box.width/2 - tip.offsetWidth/2, document.documentElement.clientWidth - tip.offsetWidth - 8));
  tip.style.left = left + 'px';
  tip.style.top = (box.top - tip.offsetHeight - 8 > 4 ? box.top - tip.offsetHeight - 8 : box.bottom + 8) + 'px';
});
addEventListener('scroll', () => { tipFor = null; tip.classList.remove('on'); }, true);

async function start() {
  try { state.user = await request('oturum'); }
  catch (error) { $('#app').innerHTML = `<main class="offline">${mark(48)}<h1>Bağlantı kurulamadı</h1>${empty('hata', esc(error.message), '<button type="button" class="primary" data-act="retry">Yeniden dene</button>')}</main>`; return; }
  if (state.user.kurulum || !state.user.ad) return login();
  addEventListener('hashchange', () => { tipFor = null; tip.classList.remove('on'); render(); });
  await render();
}
start();

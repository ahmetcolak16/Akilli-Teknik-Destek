// Adres çubuğundaki yol: #ariza?durum=acik, #ariza/12, #rapor ... Filtreler yenilemede ve geri tuşunda korunur.
import {state} from './core.js';
const pages = ['ariza', 'rapor', 'cihaz', 'teknisyen', 'kullanici'];
export function route() {
  const [path, search = ''] = location.hash.slice(1).split('?');
  const [name, id] = path.split('/');
  const page = state.user.yonetici && pages.includes(name) ? name : 'ariza';
  return {page, id: page === 'ariza' ? id : undefined, params: Object.fromEntries([...new URLSearchParams(search)].filter(([, value]) => value))};
}
export const navigate = path => { if (location.hash !== '#' + path) location.hash = path; };
export function setParams(changes) {
  const {page, params} = route();
  const next = Object.fromEntries(Object.entries({...params, ...changes}).filter(([, value]) => value));
  const text = new URLSearchParams(next).toString();
  history.replaceState(null, '', '#' + page + (text && '?' + text));
}
// Ekranı yeniden çizen işlev app.js tarafından verilir; modüller birbirini döngüsel çağırmaz.
let draw = async () => {};
export const onRefresh = work => { draw = work; };
export const refresh = () => draw();

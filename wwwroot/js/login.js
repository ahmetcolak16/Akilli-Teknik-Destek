// Giriş, kayıt ve ilk yönetici kurulumu.
import {$, esc, request, state} from './core.js';
import {icon, brand} from './icons.js';
import {scene} from './scene.js';
import {showDialog, showValidity} from './layers.js';

function reveal(show) {
  const toggle = $('.reveal');
  $('#login-password').type = show ? 'text' : 'password';
  toggle.innerHTML = icon(show ? 'gizle' : 'goster', 20);
  toggle.title = show ? 'Parolayı gizle' : 'Parolayı göster';
  toggle.setAttribute('aria-label', toggle.title);
}
const control = (name, label, body, after = '') => `<div class="field"><label for="login-${name}">${label}</label><div class="control">${body}</div>${after}</div>`;

export function login(register = false, email = '') {
  const first = state.user.kurulum, creating = first || register;
  const title = first ? 'İlk yönetici hesabı' : register ? 'Hesap oluştur' : 'Hesabınıza giriş yapın';
  document.title = title + ' · Akıllı Teknik Destek';
  const form = `<form id="login" data-register="${register}">
      <h1>${title}</h1>
      <p role="alert" class="form-error"></p>
      ${creating ? control('name', 'Ad soyad', `<input id="login-name" type="text" name="name" autocomplete="name" required maxlength="160">`) : ''}
      ${control('email', 'E-posta', `<input id="login-email" type="email" name="email" value="${esc(email)}" autocomplete="username" placeholder="ad.soyad@sirket.com" required maxlength="254">`)}
      ${control('password', 'Parola', `<input id="login-password" name="password" type="password" placeholder=" " required maxlength="128"
          ${creating ? 'minlength="8" autocomplete="new-password" aria-describedby="password-hint"' : 'autocomplete="current-password"'}>
          <button type="button" class="ghost reveal" aria-controls="login-password" data-act="reveal"></button>`,
        `${creating ? `<small id="password-hint">${icon('onay', 14)}En az 8 karakter kullanın.</small>` : ''}
        <small class="caps" role="status" hidden>${icon('uyari', 14)}Caps Lock açık.</small>`)}
      ${creating ? '' : `<div class="login-options"><label class="remember"><input type="checkbox" name="remember"> Oturumu açık tut</label>
        <button type="button" class="link" data-act="forgot">Parolamı unuttum</button></div>`}
      <button type="submit" class="login-submit"><span>${creating ? 'Hesabı oluştur ve giriş yap' : 'Giriş yap'}</span><i>${icon('ileri', 20)}</i></button>
      ${first ? '' : `<p class="login-foot">${register ? 'Zaten hesabınız var mı?' : 'Hesabınız yok mu?'}
        <button type="button" class="link" data-act="${register ? 'to-login' : 'to-register'}">${register ? 'Girişe dön' : 'Hesap oluştur'}</button></p>`}
    </form>`;
  // Girişten kayda geçerken sahne yerinde kalır, yalnızca form değişir.
  if ($('.login')) $('#login').outerHTML = form;
  else $('#app').innerHTML = `<div class="login"><main><div class="login-top">${brand(38)}</div>${form}</main>
    <section class="login-scene"><h2>Arıza Yönetim Sistemi</h2>${scene()}</section></div>`;
  reveal(false);
  const emailInput = $('#login-email'), password = $('#login-password'), caps = $('.caps');
  emailInput.addEventListener('blur', () => { if (emailInput.value) showValidity(emailInput); });
  for (const type of ['keydown', 'keyup']) password.addEventListener(type, event => { caps.hidden = !event.getModifierState('CapsLock'); });
  password.addEventListener('blur', () => { caps.hidden = true; });
}

export const loginActions = {
  reveal: () => reveal($('#login-password').type === 'password'),
  'to-register': () => { login(true, $('#login-email').value); $('#login-name').focus(); },
  'to-login': () => { login(false, $('#login-email').value); $('#login-email').focus(); },
  forgot: () => showDialog(`<section class="confirm"><h2 id="dialog-title">Parola yardımı</h2>
      <p>Parolanızı sıfırlamak için kurumunuzun Akıllı Teknik Destek yöneticisine başvurun. Yöneticiniz hesabınıza yeni bir parola tanımlayabilir.</p>
      <footer><button type="button" class="primary" data-act="cancel">Anladım</button></footer></section>`, {focus: 'footer button', kind: 'modal'})
};

export async function submitLogin(form, button) {
  const values = Object.fromEntries(new FormData(form)), failure = $('.form-error', form), stage = $('.scene');
  const creating = state.user.kurulum || form.dataset.register === 'true';
  const text = button.firstElementChild, label = text.textContent;
  const locked = [...form.elements].filter(element => !element.disabled);
  values.remember = values.remember === 'on';
  failure.textContent = '';
  stage?.classList.remove('alarm');
  for (const element of locked) element.disabled = true;
  button.setAttribute('aria-busy', 'true');
  text.textContent = creating ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…';
  try {
    if (state.user.kurulum) await request('kurulum', values);
    else if (creating) await request('kayit', values);
    await request('giris', values);
    // Kopuk hat bağlanır; sayfa hemen ardından açılır.
    stage?.classList.add('fixed');
    button.classList.add('entered');
    text.textContent = 'Giriş yapıldı';
    if (stage && stage.getBoundingClientRect().width && !matchMedia('(prefers-reduced-motion:reduce)').matches) await new Promise(done => setTimeout(done, 420));
    location.replace('/');
  } catch (error) {
    failure.textContent = error.message;
    stage?.classList.add('alarm');
    for (const element of locked) element.disabled = false;
    button.removeAttribute('aria-busy');
    text.textContent = label;
    if (!creating) { form.elements.password.value = ''; reveal(false); }
    (form.elements.password.value ? button : form.elements.password).focus();
  }
}

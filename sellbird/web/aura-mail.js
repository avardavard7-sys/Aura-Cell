// Aura: простое подключение почты — адрес и пароль приложения.
// Экран «Настройки → Почтовые ящики». Вход сначала проверяется на почтовом
// сервере, и только рабочий сохраняется (POST /api/aura/mail/connect).
(() => {
const HELP = {
  'gmail.com': 'Gmail: включите двухэтапную проверку в аккаунте Google, затем создайте пароль приложения ' +
    '(Аккаунт Google → Безопасность → Пароли приложений) и вставьте его сюда.',
  'mail.ru': 'Mail.ru: Настройки → Безопасность → Пароли для внешних приложений. Создайте пароль и вставьте его сюда.',
  'yandex': 'Яндекс: Настройки → Безопасность → Пароли приложений → Почта. Также включите доступ по IMAP в настройках Почты.',
};
function hintFor(address) {
  const domain = (address.split('@')[1] || '').toLowerCase();
  if (domain === 'gmail.com' || domain === 'googlemail.com') return HELP['gmail.com'];
  if (['mail.ru', 'bk.ru', 'inbox.ru', 'list.ru', 'internet.ru'].includes(domain)) return HELP['mail.ru'];
  if (domain.startsWith('yandex.') || domain === 'ya.ru') return HELP.yandex;
  return 'Нужен пароль приложения, а не обычный пароль от почты. Он создаётся в настройках безопасности почтового аккаунта.';
}
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };

function build() {
  if (document.getElementById('aura-mail-card')) return true;
  const list = document.getElementById('inboxes-list');
  if (!list) return false;
  const status = el('span', {className: 'email-tag', id: 'aura-mail-status'});
  const address = el('input', {type: 'email', className: 'form-input', id: 'aura-mail-address', autocomplete: 'off', placeholder: 'name@company.kz'});
  const password = el('input', {type: 'password', className: 'form-input', id: 'aura-mail-password', autocomplete: 'off', placeholder: 'Пароль приложения'});
  const smtp = el('input', {type: 'text', className: 'form-input', id: 'aura-mail-smtp', autocomplete: 'off', placeholder: 'smtp.example.com'});
  const imap = el('input', {type: 'text', className: 'form-input', id: 'aura-mail-imap', autocomplete: 'off', placeholder: 'imap.example.com'});
  const servers = el('div', {id: 'aura-mail-servers', hidden: true},
    el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: 'aura-mail-smtp', textContent: 'Сервер отправки (SMTP)'}), smtp),
    el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: 'aura-mail-imap', textContent: 'Сервер чтения (IMAP)'}), imap));
  const hint = el('p', {className: 'desc', id: 'aura-mail-hint', textContent: hintFor('')});
  const button = el('button', {type: 'button', className: 'btn btn-primary btn-sm', textContent: 'Подключить почту'});
  const other = el('button', {type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Указать серверы вручную'});
  other.style.marginLeft = '8px';
  other.addEventListener('click', () => { servers.hidden = !servers.hidden; });
  address.addEventListener('input', () => { hint.textContent = hintFor(address.value); });
  button.addEventListener('click', async () => {
    const payload = {address: address.value.trim(), password: password.value};
    if (!servers.hidden) { payload.smtp_host = smtp.value.trim(); payload.imap_host = imap.value.trim(); }
    if (!payload.address || !payload.password) { showToast('Введите адрес почты и пароль приложения.', 'error'); return; }
    button.disabled = true; button.textContent = 'Проверяем вход…';
    let data = null;
    try {
      const r = await authFetch('/api/aura/mail/connect', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
      data = await r.json().catch(() => null);
    } catch { data = null; }
    button.disabled = false; button.textContent = 'Подключить почту';
    if (data && data.success) {
      password.value = '';
      showToast(data.message, 'success');
      refresh();
      if (typeof loadCurrentTab === 'function') loadCurrentTab();
    } else {
      if (data && data.need_servers) servers.hidden = false;
      showToast((data && data.message) || 'Не удалось подключить. Панель ещё запущена?', 'error');
    }
  });
  const card = el('div', {className: 'card', id: 'aura-mail-card'},
    el('div', {className: 'settings-row'},
      el('div', null,
        el('h3', null, 'Быстрое подключение почты ', status),
        el('p', {className: 'desc', textContent: 'Самый простой способ: адрес и пароль приложения. Aura проверит вход, ' +
          'сохранит его на этом компьютере и будет отправлять с этого ящика и читать ответы. Подходит для Gmail, Mail.ru, Яндекса и любой почты с SMTP.'}),
        hint),
      el('div', {className: 'fields'},
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: 'aura-mail-address', textContent: 'Адрес почты'}), address),
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: 'aura-mail-password', textContent: 'Пароль приложения'}), password),
        servers,
        el('div', null, button, other))));
  card.style.marginBottom = '16px';
  list.before(card);
  return true;
}
async function refresh() {
  if (!build() || typeof api !== 'function') return;
  const data = await api('/api/aura/mail');
  const status = document.getElementById('aura-mail-status');
  if (!status || !data) return;
  status.textContent = data.connected ? 'подключена: ' + data.address : '';
  status.className = 'email-tag' + (data.connected ? ' verified' : '');
}
function watch() {
  const screen = document.getElementById('inboxes');
  if (!screen) return;
  let shown = screen.classList.contains('active');
  if (shown) refresh(); else build();
  new MutationObserver(() => {
    const now = screen.classList.contains('active');
    if (now && !shown) refresh();
    shown = now;
  }).observe(screen, {attributes: true, attributeFilter: ['class']});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();

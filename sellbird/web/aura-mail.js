// Aura: простое подключение почты — адрес и пароль приложения.
// Экран «Настройки → Почтовые ящики». Вход сначала проверяется на почтовом
// сервере, и только рабочий сохраняется (POST /api/aura/mail/connect).
(() => {
// Пошаговая подсказка под выбранный почтовый сервис: [текст, ссылка?].
const STEPS = {
  gmail: [
    ['Откройте настройки безопасности Google и включите «Двухэтапную аутентификацию» (без неё пароли приложений недоступны).', 'https://myaccount.google.com/security'],
    ['Откройте страницу «Пароли приложений».', 'https://myaccount.google.com/apppasswords'],
    ['В поле названия напишите Aura и нажмите «Создать». Google покажет пароль из 16 букв.'],
    ['Скопируйте эти 16 букв и вставьте в поле «Пароль приложения» справа. В поле «Адрес почты» — ваш адрес Gmail целиком.'],
    ['Нажмите «Подключить почту». Aura проверит вход и скажет, получилось ли.'],
  ],
  mailru: [
    ['Откройте в Mail.ru «Пароли для внешних приложений».', 'https://account.mail.ru/user/2-step-auth/passwords'],
    ['Нажмите «Добавить», назовите Aura, выберите доступ к почте (IMAP и SMTP).'],
    ['Скопируйте показанный пароль и вставьте в поле «Пароль приложения» справа. В поле «Адрес почты» — ваш адрес целиком.'],
    ['Нажмите «Подключить почту».'],
  ],
  yandex: [
    ['В настройках Яндекс Почты откройте «Почтовые программы» и разрешите доступ по IMAP.', 'https://mail.yandex.ru/#setup/client'],
    ['Откройте «Пароли приложений» в Яндекс ID и создайте пароль для «Почты».', 'https://id.yandex.ru/security/app-passwords'],
    ['Скопируйте пароль и вставьте в поле «Пароль приложения» справа. В поле «Адрес почты» — ваш адрес целиком.'],
    ['Нажмите «Подключить почту».'],
  ],
  other: [
    ['Впишите адрес почты, с которого Aura будет отправлять письма.'],
    ['В настройках безопасности вашей почты создайте «пароль приложения» (иногда называется «пароль для внешних программ»). Обычный пароль от почты чаще всего не подойдёт.'],
    ['Если почта на своём домене, нажмите «Указать серверы вручную» и впишите серверы SMTP и IMAP: их даёт ваш почтовый сервис или хостинг.'],
    ['Нажмите «Подключить почту».'],
  ],
};
function stepsFor(address) {
  const domain = (address.split('@')[1] || '').toLowerCase();
  if (!domain || domain === 'gmail.com' || domain === 'googlemail.com') return STEPS.gmail;
  if (['mail.ru', 'bk.ru', 'inbox.ru', 'list.ru', 'internet.ru'].includes(domain)) return STEPS.mailru;
  if (domain.startsWith('yandex.') || domain === 'ya.ru') return STEPS.yandex;
  return STEPS.other;
}
function renderSteps(list, address) {
  list.textContent = '';
  for (const [text, link] of stepsFor(address)) {
    const li = document.createElement('li');
    li.style.marginBottom = '6px';
    li.append(text);
    if (link) {
      const a = document.createElement('a');
      a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = ' Открыть страницу';
      li.append(a);
    }
    list.append(li);
  }
}
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };

function build(screenId) {
  const cid = 'aura-mail-card-' + screenId;
  if (document.getElementById(cid)) return true;
  let before = null;
  if (screenId === 'inboxes') before = document.getElementById('inboxes-list');
  else {
    // «Отправка и ключи»: над блоком «Почтовый сервис»; сложные способы прячем.
    const active = document.getElementById('active-provider');
    before = active && active.closest('.subhead');
  }
  if (!before) return false;
  const status = el('span', {className: 'email-tag aura-mail-status'});
  const address = el('input', {type: 'email', className: 'form-input', id: cid + '-address', autocomplete: 'off', placeholder: 'name@gmail.com'});
  const password = el('input', {type: 'password', className: 'form-input', id: cid + '-password', autocomplete: 'off', placeholder: 'Например: abcd efgh ijkl mnop'});
  const smtp = el('input', {type: 'text', className: 'form-input', id: cid + '-smtp', autocomplete: 'off', placeholder: 'smtp.example.com'});
  const imap = el('input', {type: 'text', className: 'form-input', id: cid + '-imap', autocomplete: 'off', placeholder: 'imap.example.com'});
  const servers = el('div', {hidden: true},
    el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: cid + '-smtp', textContent: 'Сервер отправки (SMTP)'}), smtp),
    el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: cid + '-imap', textContent: 'Сервер чтения (IMAP)'}), imap));
  const list = el('ol', {className: 'desc'});
  list.style.cssText = 'margin:10px 0 0;padding-left:20px';
  renderSteps(list, '');
  const button = el('button', {type: 'button', className: 'btn btn-primary btn-sm', textContent: 'Подключить почту'});
  const other = el('button', {type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Указать серверы вручную'});
  other.style.marginLeft = '8px';
  other.addEventListener('click', () => { servers.hidden = !servers.hidden; });
  address.addEventListener('input', () => renderSteps(list, address.value));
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
  const card = el('div', {className: 'card', id: cid},
    el('div', {className: 'settings-row'},
      el('div', null,
        el('h3', null, 'Быстрое подключение почты ', status),
        el('p', {className: 'desc', textContent: 'Нужны две вещи: адрес почты и пароль приложения. Пароль приложения — это отдельный ' +
          'пароль для программ, его выдаёт сама почта; обычный пароль от почты сюда вводить не нужно. Как его получить:'}),
        list),
      el('div', {className: 'fields'},
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: cid + '-address', textContent: 'Адрес почты, с которого отправлять'}), address),
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: cid + '-password', textContent: 'Пароль приложения (не пароль от почты)'}), password),
        servers,
        el('div', null, button, other))));
  card.style.marginBottom = '16px';
  if (screenId === 'inboxes') { before.before(card); return true; }

  const head = el('div', {className: 'subhead', textContent: 'Почта'});
  before.before(head, card);
  // Вход через Google, Microsoft 365, SMTP вручную и Instantly — для специалистов.
  const advanced = before.nextElementSibling;
  if (advanced && advanced.classList.contains('card')) {
    const toggle = el('button', {type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Показать другие способы подключения (для специалистов)'});
    toggle.style.margin = '0 0 16px';
    before.hidden = true; advanced.hidden = true;
    toggle.addEventListener('click', () => {
      const show = advanced.hidden;
      before.hidden = !show; advanced.hidden = !show;
      toggle.textContent = show ? 'Скрыть другие способы подключения' : 'Показать другие способы подключения (для специалистов)';
    });
    card.after(toggle);
  }
  return true;
}
async function refresh() {
  const built = ['inboxes', 'settings'].map(build).some(Boolean);
  if (!built || typeof api !== 'function') return;
  const data = await api('/api/aura/mail');
  if (!data) return;
  for (const status of document.querySelectorAll('.aura-mail-status')) {
    status.textContent = data.connected ? 'подключена: ' + data.address : '';
    status.className = 'email-tag aura-mail-status' + (data.connected ? ' verified' : '');
  }
}
function watch() {
  for (const screenId of ['inboxes', 'settings']) {
    const screen = document.getElementById(screenId);
    if (!screen) continue;
    let shown = screen.classList.contains('active');
    if (shown) refresh(); else build(screenId);
    new MutationObserver(() => {
      const now = screen.classList.contains('active');
      if (now && !shown) refresh();
      shown = now;
    }).observe(screen, {attributes: true, attributeFilter: ['class']});
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();

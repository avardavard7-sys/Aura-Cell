// Aura: первая настройка без терминала.
// Программа не запускает работу, пока не указано название компании.
// Раньше это спрашивала команда в терминале; теперь поле есть в панели:
// на экранах «Настройки → Движок» и «Настройки → Ваша компания».
(() => {
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };

function card(screenId) {
  const id = 'aura-setup-' + screenId;
  let box = document.getElementById(id);
  if (box) return box;
  const screen = document.getElementById(screenId);
  const head = screen && screen.querySelector('.section-head');
  if (!head) return null;
  const company = el('input', {type: 'text', className: 'form-input', id: id + '-company', autocomplete: 'organization', maxLength: 120, placeholder: 'Например: ТОО «Ромашка»'});
  const name = el('input', {type: 'text', className: 'form-input', id: id + '-name', autocomplete: 'name', maxLength: 120, placeholder: 'Как подписывать письма'});
  const button = el('button', {type: 'button', className: 'btn btn-primary btn-sm', textContent: 'Сохранить'});
  button.addEventListener('click', async () => {
    if (!company.value.trim()) { showToast('Введите название вашей компании.', 'error'); company.focus(); return; }
    button.disabled = true;
    let data = null;
    try {
      const r = await authFetch('/api/aura/setup', {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({company: company.value, name: name.value})});
      data = await r.json().catch(() => null);
    } catch { data = null; }
    button.disabled = false;
    if (data && data.success) { showToast(data.message, 'success'); refresh(); if (typeof loadCurrentTab === 'function') loadCurrentTab(); }
    else showToast((data && data.message) || 'Не удалось сохранить. Панель ещё запущена?', 'error');
  });
  box = el('div', {className: 'card', id},
    el('div', {className: 'settings-row'},
      el('div', null,
        el('h3', {textContent: 'Первая настройка'}),
        el('p', {className: 'desc', textContent: 'Чтобы Aura могла начать работу, укажите название вашей компании. ' +
          'Оно стоит в подписи писем. Остальное — что вы продаёте и кому — заполняется в разделе «Ваша компания».'})),
      el('div', {className: 'fields'},
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: id + '-company', textContent: 'Название компании'}), company),
        el('div', {className: 'form-group'}, el('label', {className: 'form-label', htmlFor: id + '-name', textContent: 'Ваше имя'}), name),
        button)));
  box.style.marginBottom = '16px';
  head.after(box);
  return box;
}

async function refresh() {
  if (typeof api !== 'function') return;
  const data = await api('/api/aura/setup');
  if (!data) return;
  for (const screenId of ['controls', 'company']) {
    const box = card(screenId);
    if (!box) continue;
    // На «Движке» карточка нужна только пока настройка не завершена.
    box.hidden = screenId === 'controls' && !data.needs_setup;
    const company = box.querySelector('input[id$="-company"]'), name = box.querySelector('input[id$="-name"]');
    if (document.activeElement !== company) company.value = data.company || '';
    if (document.activeElement !== name) name.value = data.name || '';
  }
}

// Вход в аккаунт Claude (экран «Настройки → Подключение и права»).
function claudeCard() {
  let box = document.getElementById('aura-claude-card');
  if (box) return box;
  const screen = document.getElementById('agent');
  const head = screen && screen.querySelector('.section-head');
  if (!head) return null;
  const status = el('span', {className: 'email-tag', id: 'aura-claude-status'});
  const text = el('p', {className: 'desc', id: 'aura-claude-text'});
  const button = el('button', {type: 'button', className: 'btn btn-primary btn-sm', id: 'aura-claude-login', textContent: 'Войти в Claude'});
  button.addEventListener('click', async () => {
    button.disabled = true;
    let data = null;
    try { data = await (await authFetch('/api/aura/claude/login', {method: 'POST'})).json(); } catch { data = null; }
    showToast((data && data.message) || 'Не удалось открыть вход.', data && data.success ? 'success' : 'error');
    for (let i = 0; data && data.success && i < 150; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const st = await api('/api/aura/claude');
      if (st && st.signed_in) { showToast('Вход в Claude выполнен.', 'success'); break; }
      if (st && !st.signing_in && i > 5) break;
    }
    button.disabled = false;
    refreshClaude();
  });
  box = el('div', {className: 'card', id: 'aura-claude-card'},
    el('div', {className: 'settings-row'},
      el('div', null, el('h3', null, 'Аккаунт Claude ', status), text),
      el('div', {className: 'fields'}, button)));
  box.style.marginBottom = '16px';
  head.after(box);
  return box;
}
async function refreshClaude() {
  const box = claudeCard();
  if (!box || typeof api !== 'function') return;
  const st = await api('/api/aura/claude');
  if (!st) return;
  const status = document.getElementById('aura-claude-status');
  const text = document.getElementById('aura-claude-text');
  const button = document.getElementById('aura-claude-login');
  status.textContent = st.signed_in ? 'вход выполнен' : (st.installed ? 'нужен вход' : 'не установлен');
  status.className = 'email-tag ' + (st.signed_in ? 'verified' : 'risky');
  text.textContent = !st.installed
    ? 'Aura думает через Claude Code, а на этом компьютере он не установлен. Откройте окно «Спросить Aura»: там есть строка для установки.'
    : st.signed_in ? 'Aura подключена к вашему аккаунту Claude и может искать, писать письма и отвечать в чате.'
    : 'Нажмите кнопку: в браузере откроется страница Claude. Войдите и разрешите доступ — больше ничего делать не нужно.';
  button.hidden = !st.installed || !!st.signed_in;
}

// Журнал событий: строки по одной, в подписях Aura вместо технического имени.
// Меняется только показ; сам файл журнала остаётся как есть.
function tidyLog() {
  const view = document.getElementById('log-viewer');
  if (!view) return;
  view.style.whiteSpace = 'pre-wrap';
  view.style.overflowWrap = 'anywhere';
  const clean = text => text
    .replace(/\[(?:sellbird|harvey)(?:\.([a-z_]+))?\]/g, (_, part) => '[aura' + (part ? '.' + part : '') + ']')
    .replace(/[A-Za-z]:\\[^\s"']*?\\(?:sellbird|harvey)\\/gi, 'папка Aura\\')
    .replace(/(?:\/[^\s"']*)?\/(?:sellbird|harvey)\//gi, 'папка Aura/')
    .replace(/\bsellbird(?:\.local)?\.yaml\b/g, 'файле настроек')
    .replace(/\b(?:Sellbird|Harvey)\b/g, 'Aura');
  const apply = () => {
    const now = view.textContent, next = clean(now);
    if (next !== now) view.textContent = next;
  };
  apply();
  new MutationObserver(apply).observe(view, {childList: true, characterData: true, subtree: true});
}

// Имена скачиваемых файлов начинаются с aura-.
function renameDownloads() {
  const original = window.downloadCsv;
  if (typeof original !== 'function' || original.auraNamed) return;
  const named = function (url, name, button) { return original.call(this, url, String(name).replace(/^sellbird/i, 'aura'), button); };
  named.auraNamed = true;
  window.downloadCsv = named;
}

function watch() {
  tidyLog();
  renameDownloads();
  const agentScreen = document.getElementById('agent');
  if (agentScreen) {
    let on = agentScreen.classList.contains('active');
    if (on) refreshClaude();
    new MutationObserver(() => {
      const now = agentScreen.classList.contains('active');
      if (now && !on) refreshClaude();
      on = now;
    }).observe(agentScreen, {attributes: true, attributeFilter: ['class']});
  }
  for (const screenId of ['controls', 'company']) {
    const screen = document.getElementById(screenId);
    if (!screen) continue;
    let shown = screen.classList.contains('active');
    if (shown) refresh();
    new MutationObserver(() => {
      const now = screen.classList.contains('active');
      if (now && !shown) refresh();
      shown = now;
    }).observe(screen, {attributes: true, attributeFilter: ['class']});
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();

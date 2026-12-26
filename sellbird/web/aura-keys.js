// Aura: ключи источников поиска вводятся в панели, а не в файле .env.
// Экран «Настройки → Отправка и ключи». Значения уходят только на сервер
// этой же панели (POST /api/settings/env) и обратно не показываются.
(() => {
const FIELDS = [
  ['TWOGIS_API_KEY', 'Ключ API 2ГИС', 'Ключ с dev.2gis.com'],
  ['SERPER_API_KEY', 'Ключ API Serper', 'Поиск Google: 2500 запросов бесплатно'],
  ['TINYFISH_API_KEY', 'Ключ API TinyFish', 'Бесплатный веб-поиск по ключу'],
  ['SCAVIO_API_KEY', 'Ключ API Scavio', 'Google Maps и поиск Google'],
  ['DATAFORSEO_LOGIN', 'Логин DataForSEO', 'Логин из раздела API Access', 'text'],
  ['DATAFORSEO_PASSWORD', 'Пароль API DataForSEO', 'Пароль API, не пароль от аккаунта'],
];
const id = k => 'aura-key-' + k.toLowerCase();

function build() {
  if (document.getElementById('aura-keys-card')) return true;
  const anchor = document.getElementById('reoon-key');
  const after = anchor && anchor.closest('.card');
  if (!after) return false;
  const head = document.createElement('div');
  head.className = 'subhead';
  head.textContent = 'Источники поиска компаний ';
  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = 'Необязательно: OpenStreetMap работает без ключа';
  head.append(hint);

  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'aura-keys-card';
  const row = document.createElement('div');
  row.className = 'settings-row';
  const info = document.createElement('div');
  const h = document.createElement('h3');
  h.textContent = 'Ключи источников';
  const p = document.createElement('p');
  p.className = 'desc';
  p.textContent = 'Вставьте ключ сервиса, в котором Aura будет искать компании. ' +
    'Для Казахстана и России лучше всего подходит 2ГИС. Ключ сохраняется на этом ' +
    'компьютере и больше не показывается. Источник выбирается в разделе «Исходящие → Поиск компаний».';
  info.append(h, p);
  const fields = document.createElement('div');
  fields.className = 'fields';
  for (const [key, label, placeholder, type] of FIELDS) {
    const group = document.createElement('div');
    group.className = 'form-group';
    const l = document.createElement('label');
    l.className = 'form-label';
    l.htmlFor = id(key);
    l.textContent = label + ' ';
    const status = document.createElement('span');
    status.className = 'email-tag';
    status.id = id(key) + '-status';
    l.append(status);
    const input = document.createElement('input');
    input.type = type || 'password';
    input.className = 'form-input';
    input.id = id(key);
    input.autocomplete = 'off';
    input.dataset.placeholder = placeholder;
    input.placeholder = placeholder;
    group.append(l, input);
    fields.append(group);
  }
  const save = document.createElement('button');
  save.className = 'btn btn-primary btn-sm';
  save.type = 'button';
  save.textContent = 'Сохранить ключи источников';
  save.addEventListener('click', saveKeys);
  fields.append(save);
  row.append(info, fields);
  card.append(row);
  after.after(head, card);
  return true;
}

async function refresh() {
  if (!build() || typeof api !== 'function') return;
  const data = await api('/api/settings');
  const set = (data && data.discovery_keys_set) || {};
  for (const [key] of FIELDS) {
    const input = document.getElementById(id(key));
    const status = document.getElementById(id(key) + '-status');
    if (!input || !status) continue;
    input.value = '';
    input.placeholder = set[key] ? 'Сохранено. Чтобы изменить, введите новое значение.'
                                 : input.dataset.placeholder;
    status.textContent = set[key] ? 'сохранён' : '';
    status.className = 'email-tag' + (set[key] ? ' verified' : '');
  }
}

async function saveKeys() {
  const payload = {};
  for (const [key] of FIELDS) {
    const value = (document.getElementById(id(key)).value || '').trim();
    if (value) payload[key] = value;
  }
  if (!Object.keys(payload).length) { showToast('Сначала введите хотя бы один ключ.', 'error'); return; }
  const data = await api('/api/settings/env', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
  });
  if (data && data.success) showToast('Ключи источников сохранены.', 'success');
  else showToast((data && data.message) || 'Не удалось сохранить. Панель ещё запущена?', 'error');
  refresh();
}

function watch() {
  const screen = document.getElementById('settings');
  if (!screen) return;
  let shown = screen.classList.contains('active');
  if (shown) refresh(); else build();
  new MutationObserver(() => {
    const now = screen.classList.contains('active');
    if (now && !shown) refresh();
    shown = now;
  }).observe(screen, {attributes: true, attributeFilter: ['class']});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
else watch();
})();

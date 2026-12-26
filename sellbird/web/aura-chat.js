// Aura: окно разговора с агентом прямо в панели.
// Сообщение уходит только на сервер этой же панели (POST /api/aura/chat).
// Агент читает данные, готовит черновики и предлагает; одобрение, отправка
// и настройки остаются вашими нажатиями.
(() => {
const KEY = 'aura:chat';
const HELLO = 'Привет! Я Аура. Спросите, что сейчас происходит, или дайте задачу: ' +
  'разобрать ответы, подготовить письмо, оценить стоимость поиска, подсказать следующий шаг.';
const IDEAS = ['Что требует моего внимания?', 'Что осталось настроить?', 'Как дела у кампаний?'];
let history = [];
try { history = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { history = []; }
if (!Array.isArray(history)) history = [];
const INSTALL = 'Как установить: нажмите Win + R, вставьте строку ниже и нажмите Enter. ' +
  'После установки закройте и снова откройте Aura, затем нажмите «Войти в Claude».\n\n' +
  'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"';
let busy = false;

const css = document.createElement('style');
css.textContent = `
#aura-chat-open{position:fixed;right:20px;bottom:92px;z-index:60;display:flex;align-items:center;gap:8px;
 padding:10px 16px;border-radius:99px;border:1px solid rgba(150,215,255,.45);cursor:pointer;
 background:#9fd8ff;color:#06102a;font:600 14px/1 inherit;box-shadow:0 8px 28px rgba(0,0,0,.45)}
#aura-chat-open:focus-visible,#aura-chat button:focus-visible,#aura-chat textarea:focus-visible{outline:2px solid #fff;outline-offset:2px}
#aura-chat{position:fixed;right:20px;bottom:92px;z-index:61;width:min(420px,calc(100vw - 24px));
 height:min(600px,calc(100vh - 120px));display:none;flex-direction:column;border-radius:18px;overflow:hidden;
 background:#0c1638;border:1px solid rgba(150,215,255,.3);box-shadow:0 18px 60px rgba(0,0,0,.6);color:#eaf2ff}
#aura-chat.open{display:flex}
#aura-chat header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;
 border-bottom:1px solid rgba(150,215,255,.18);font-weight:600}
#aura-chat header button{background:none;border:0;color:#c9d8f5;cursor:pointer;font-size:14px;padding:4px 8px;border-radius:8px}
#aura-chat .log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
#aura-chat .msg{max-width:88%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
#aura-chat .msg.user{align-self:flex-end;background:#9fd8ff;color:#06102a;border-bottom-right-radius:4px}
#aura-chat .msg.aura{align-self:flex-start;background:#17244f;border-bottom-left-radius:4px}
#aura-chat .msg.note{align-self:center;background:none;color:#f3c26b;font-size:13px;text-align:center}
#aura-chat .ideas{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}
#aura-chat .ideas button{background:#17244f;color:#d6e6ff;border:1px solid rgba(150,215,255,.25);border-radius:99px;
 padding:6px 10px;font-size:12.5px;cursor:pointer}
#aura-chat form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(150,215,255,.18)}
#aura-chat textarea{flex:1;resize:none;height:44px;max-height:120px;border-radius:12px;padding:10px 12px;
 background:#0a1230;color:#eaf2ff;border:1px solid rgba(150,215,255,.3);font:inherit;font-size:14px}
#aura-chat form button{border:0;border-radius:12px;padding:0 16px;background:#9fd8ff;color:#06102a;font-weight:600;cursor:pointer}
#aura-chat form button:disabled{opacity:.55;cursor:default}
@media (max-width:640px){#aura-chat-open{right:12px;bottom:84px;padding:10px 12px}#aura-chat{right:12px;bottom:84px}}
`;
document.head.append(css);

const open = document.createElement('button');
open.id = 'aura-chat-open'; open.type = 'button';
open.textContent = 'Спросить Aura';
open.setAttribute('aria-haspopup', 'dialog');

const box = document.createElement('section');
box.id = 'aura-chat';
box.setAttribute('role', 'dialog');
box.setAttribute('aria-label', 'Разговор с Aura');
const head = document.createElement('header');
const title = document.createElement('span'); title.textContent = 'Aura';
const tools = document.createElement('span');
const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = 'Очистить';
const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Закрыть';
close.setAttribute('aria-label', 'Закрыть разговор');
tools.append(clear, close); head.append(title, tools);
const log = document.createElement('div'); log.className = 'log'; log.setAttribute('aria-live', 'polite');
const ideas = document.createElement('div'); ideas.className = 'ideas';
const form = document.createElement('form');
const input = document.createElement('textarea');
input.placeholder = 'Напишите вопрос или задачу'; input.setAttribute('aria-label', 'Сообщение для Aura');
input.maxLength = 4000;
const send = document.createElement('button'); send.type = 'submit'; send.textContent = 'Отправить';
form.append(input, send);
box.append(head, log, ideas, form);

function bubble(role, text) {
  const el = document.createElement('div');
  el.className = 'msg ' + role + ' message-body';   // message-body: перевод панели не трогает переписку
  if (role === 'aura') {
    // Ответы приходят с разметкой: **жирный** показываем жирным, без звёздочек.
    text.split(/\*\*(.+?)\*\*/g).forEach((part, i) => {
      if (!part) return;
      if (i % 2) { const b = document.createElement('strong'); b.textContent = part; el.append(b); }
      else el.append(part.replace(/^#{1,4} /gm, '').replace(/`([^`]+)`/g, '$1'));
    });
  } else el.textContent = text;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}
function render() {
  log.textContent = '';
  bubble('aura', HELLO);
  for (const turn of history) bubble(turn.role === 'user' ? 'user' : 'aura', turn.text);
  ideas.textContent = '';
  if (!history.length) for (const text of IDEAS) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => ask(text));
    ideas.append(b);
  }
}
function save() {
  try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-24))); } catch { /* ignore */ }
}
async function ask(text) {
  text = (text || '').trim();
  if (!text || busy) return;
  busy = true; send.disabled = true; input.value = '';
  ideas.textContent = '';
  bubble('user', text);
  const wait = bubble('note', 'Aura думает…');
  let data = null;
  try {
    const r = await authFetch('/api/aura/chat', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({message: text, history: history.slice(-12)}),
    });
    data = await r.json().catch(() => null);
  } catch { data = null; }
  wait.remove();
  if (data && data.success && data.reply) {
    history.push({role: 'user', text}, {role: 'aura', text: data.reply});
    save();
    bubble('aura', data.reply);
    if (typeof loadAgentReport === 'function') loadAgentReport();
  } else {
    bubble('note', (data && data.message) || 'Не удалось получить ответ. Панель ещё запущена?');
    if (data && data.need_login) offerLogin(text);
    if (data && data.need_install) bubble('aura', INSTALL);
  }
  busy = false; send.disabled = false; input.focus();
}

// Вход в аккаунт Claude: открывает страницу разрешения в браузере и ждёт.
function offerLogin(retryText) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Войти в Claude';
  b.style.cssText = 'align-self:center;border:0;border-radius:12px;padding:9px 16px;background:#9fd8ff;color:#06102a;font-weight:600;cursor:pointer';
  b.addEventListener('click', async () => {
    b.disabled = true;
    let data = null;
    try { data = await (await authFetch('/api/aura/claude/login', {method: 'POST'})).json(); } catch { data = null; }
    const note = bubble('note', (data && data.message) || 'Не удалось открыть вход.');
    if (!data || !data.success) { b.disabled = false; return; }
    for (let i = 0; i < 150; i++) {            // до пяти минут
      await new Promise(r => setTimeout(r, 2000));
      let st = null;
      try { st = await (await authFetch('/api/aura/claude')).json(); } catch { st = null; }
      if (st && st.signed_in) {
        note.textContent = 'Вход выполнен.'; b.remove();
        if (retryText) ask(retryText);
        return;
      }
      if (st && !st.signing_in && i > 5) break;
    }
    note.textContent = 'Вход не завершён. Нажмите кнопку ещё раз и разрешите доступ на открывшейся странице.';
    b.disabled = false;
  });
  log.append(b); log.scrollTop = log.scrollHeight;
}

open.addEventListener('click', () => { box.classList.add('open'); open.style.display = 'none'; render(); input.focus(); });
function shut() { box.classList.remove('open'); open.style.display = ''; open.focus(); }
close.addEventListener('click', shut);
clear.addEventListener('click', () => { history = []; save(); render(); });
box.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); }
});
document.body.append(open, box);
})();

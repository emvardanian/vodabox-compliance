import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const errors = [];

const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
  url: 'http://localhost:5173/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
});
const { window } = dom;
window.addEventListener('error', (e) => errors.push(`window error: ${e.message}`));

// Прокидаємо глобали, які очікують модулі.
global.window = window;
global.document = window.document;
global.URL = window.URL;
global.Blob = window.Blob;

// Мінімальний localStorage (jsdom дає свій, але переконаємось що він порожній).
window.localStorage.clear();

await import(`file://${ROOT}/src/app.js`);
await new Promise((r) => setTimeout(r, 300));

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];

const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' -> ' + extra}`);
  if (!cond) errors.push(name);
};

check('рендер фаз', $$('.phase').length === 8, `${$$('.phase').length}`);
check('рендер завдань', $$('.task').length === 33, `${$$('.task').length}`);
check('рендер ризиків', $$('.risk').length === 9, `${$$('.risk').length}`);
check('рендер рутини', $$('#routine tr').length === 7, `${$$('#routine tr').length}`);
check('рендер заборон', $$('#donts li').length === 7, `${$$('#donts li').length}`);
// У jsdom немає мережевого import(), тому Supabase недоступний.
// Це і є перевірка деградації: застосунок мусить лишитись робочим на localStorage.
check('фолбек на локальне збереження', $('#mode').textContent === 'Локально', $('#mode').textContent);
check('користувач попереджений банером', !$('#banner').hidden && /Supabase/.test($('#banner').textContent),
  `hidden=${$('#banner').hidden} text=${$('#banner').textContent}`);
check('прогрес 0%', $('.stat-value').textContent === '0%', $('.stat-value').textContent);

const openMoney = $$('.stat-value')[1].textContent;
check('відкритий ризик рахується', /\d/.test(openMoney), openMoney);
console.log('     сума відкритого ризику (ФОП):', openMoney);

// Клік по чекбоксу: todo -> doing
const first = $('.check[data-task="d1-1"]');
first.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
check('перший клік дає "у роботі"', $('.task[data-task="d1-1"]').classList.contains('is-doing'),
  $('.task[data-task="d1-1"]').className);

// doing -> done
$('.check[data-task="d1-1"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
check('другий клік дає "готово"', $('.task[data-task="d1-1"]').classList.contains('is-done'),
  $('.task[data-task="d1-1"]').className);

const riskClosed = $$('.risk').some((r) => r.classList.contains('is-closed'));
check('ризик "реєстрація потужності" закрився', riskClosed);

const money2 = $$('.stat-value')[1].textContent;
check('сума ризику зменшилась', money2 !== openMoney, `${openMoney} -> ${money2}`);
console.log('     після закриття реєстрації:', money2);

check('прогрес оновився', $('.stat-value').textContent === '3%', $('.stat-value').textContent);

// Збереження в localStorage
const saved = JSON.parse(window.localStorage.getItem('vodabox:vodabox-cherkasy:tasks') || '{}');
check('стан збережено локально', saved['d1-1']?.status === 'done', JSON.stringify(saved));

// Фільтр "готово"
$$('[data-filter]').find((b) => b.dataset.filter === 'done')
  .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
check('фільтр "готово" лишає 1 завдання', $$('.task').length === 1, `${$$('.task').length}`);

// Дедлайн
$$('[data-filter]').find((b) => b.dataset.filter === 'all')
  .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const dl = $('#deadline');
// Дату будуємо з локальних компонентів: toISOString дав би UTC і зсув на добу.
const f = new Date();
f.setDate(f.getDate() + 5);
const future = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
dl.value = future;
dl.dispatchEvent(new window.Event('change', { bubbles: true }));
await new Promise((r) => setTimeout(r, 50));
const dlText = $$('.stat-value')[2].textContent;
check('дедлайн рахує дні', /5 дн\./.test(dlText), dlText);

// Нотатка
$('[data-action="note"][data-task="d0-2"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const ta = $('textarea.note[data-task="d0-2"]');
check('нотатка розкривається', ta && !ta.hidden, String(ta?.hidden));
ta.value = 'припис №123 від 25.07';
ta.dispatchEvent(new window.Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 800));
const saved2 = JSON.parse(window.localStorage.getItem('vodabox:vodabox-cherkasy:tasks') || '{}');
check('нотатка збереглася', saved2['d0-2']?.note === 'припис №123 від 25.07', JSON.stringify(saved2['d0-2']));

console.log(errors.length ? `\nПОМИЛОК: ${errors.length}` : '\nусе зелене');
process.exit(errors.length ? 1 : 0);

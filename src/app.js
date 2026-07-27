import { PHASES, RISKS, ROUTINE, DONTS, ORGS, ALL_TASKS } from './data.js';
import * as store from './store.js';

const STATUSES = ['todo', 'doing', 'done'];
const STATUS_LABEL = { todo: 'Не почато', doing: 'У роботі', done: 'Готово' };

const state = {
  tasks: {},
  settings: { ...store.DEFAULT_SETTINGS },
  filter: 'all',
  banner: null,
};

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const taskState = (id) => state.tasks[id] ?? { status: 'todo', note: '' };
const money = (n) => n.toLocaleString('uk-UA').replace(/ /g, ' ');

function riskFine(risk) {
  return state.settings.entity === 'tov' ? risk.tov : risk.fop;
}

function riskIsOpen(risk) {
  return risk.tasks.some((id) => taskState(id).status !== 'done');
}

// Різниця в календарних днях, а не в годинах: дедлайн "завтра" це 1 день, а не 1.6.
function daysLeft(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

// ---------- render ----------

function renderStats() {
  const total = ALL_TASKS.length;
  const done = ALL_TASKS.filter((t) => taskState(t.id).status === 'done').length;
  const doing = ALL_TASKS.filter((t) => taskState(t.id).status === 'doing').length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const openRisks = RISKS.filter(riskIsOpen);
  const openMoney = openRisks.reduce((sum, r) => sum + (riskFine(r) ?? 0), 0);
  const hasPercentRisk = openRisks.some((r) => r.fineText);

  const left = daysLeft(state.settings.deadline);
  const deadlineClass = left === null ? '' : left <= 0 ? 'is-bad' : left <= 3 ? 'is-warn' : 'is-ok';
  const deadlineValue = left === null ? 'не задано'
    : left < 0 ? `прострочено на ${Math.abs(left)} дн.`
      : left === 0 ? 'сьогодні останній день'
        : `${left} дн.`;

  $('#stats').innerHTML = `
    <div class="stat">
      <span class="stat-label">Прогрес</span>
      <span class="stat-value">${pct}%</span>
      <span class="stat-sub">${done} з ${total} готово, ${doing} у роботі</span>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>
    <div class="stat">
      <span class="stat-label">Відкритий ризик</span>
      <span class="stat-value ${openMoney > 0 ? 'is-bad' : 'is-ok'}">${money(openMoney)} грн</span>
      <span class="stat-sub">${openRisks.length} з ${RISKS.length} ризиків відкрито${hasPercentRisk ? ', плюс штраф від обороту' : ''}</span>
    </div>
    <div class="stat">
      <span class="stat-label">Строк припису</span>
      <span class="stat-value ${deadlineClass}">${deadlineValue}</span>
      <span class="stat-sub">${state.settings.deadline ? `до ${state.settings.deadline}` : 'вкажіть дату в налаштуваннях'}</span>
    </div>`;
}

function renderRisks() {
  const rows = [...RISKS]
    .sort((a, b) => (riskFine(b) ?? Infinity) - (riskFine(a) ?? Infinity))
    .map((r) => {
      const open = riskIsOpen(r);
      const doneCount = r.tasks.filter((id) => taskState(id).status === 'done').length;
      const fine = r.fineText ?? `${money(riskFine(r))} грн`;
      return `
        <li class="risk ${open ? 'is-open' : 'is-closed'}">
          <div class="risk-head">
            <span class="risk-title">${esc(r.title)}</span>
            <span class="risk-fine">${esc(fine)}</span>
          </div>
          <p class="risk-note">${esc(r.note)}</p>
          <div class="risk-meta">
            <span class="pill ${open ? 'pill-bad' : 'pill-ok'}">${open ? 'відкрито' : 'закрито'}</span>
            <span class="risk-progress">${doneCount} з ${r.tasks.length} завдань</span>
          </div>
        </li>`;
    }).join('');
  $('#risks').innerHTML = rows;
}

function taskMatchesFilter(id) {
  if (state.filter === 'all') return true;
  return taskState(id).status === state.filter;
}

function renderPhases() {
  $('#phases').innerHTML = PHASES.map((phase) => {
    const visible = phase.tasks.filter((t) => taskMatchesFilter(t.id));
    if (!visible.length) return '';
    const done = phase.tasks.filter((t) => taskState(t.id).status === 'done').length;

    const tasks = visible.map((t) => {
      const st = taskState(t.id);
      const org = ORGS[t.org];
      return `
        <li class="task is-${st.status}${t.pin ? ' is-pinned' : ''}" data-task="${t.id}">
          <button class="check" data-action="cycle" data-task="${t.id}"
                  title="${STATUS_LABEL[st.status]}" aria-label="${STATUS_LABEL[st.status]}"></button>
          <div class="task-body">
            <div class="task-head">
              <span class="task-title">${esc(t.title)}</span>
              ${t.pin ? '<span class="pill pill-warn">критично</span>' : ''}
            </div>
            <p class="task-detail">${esc(t.detail)}</p>
            <div class="task-meta">
              <span class="pill pill-${org.color}">${esc(org.short)}</span>
              <span class="chip">${esc(t.effort)}</span>
              <button class="link" data-action="note" data-task="${t.id}">
                ${st.note ? 'нотатка' : '+ нотатка'}
              </button>
            </div>
            <textarea class="note" data-task="${t.id}" rows="2" placeholder="Що зроблено, номер документа, дата, де лежить доказ"
              ${st.note ? '' : 'hidden'}></textarea>
          </div>
        </li>`;
    }).join('');

    return `
      <section class="phase">
        <header class="phase-head">
          <div>
            <h2>${esc(phase.title)}</h2>
            <p class="phase-sub">${esc(phase.subtitle)}</p>
          </div>
          <span class="phase-count">${done}/${phase.tasks.length}</span>
        </header>
        <p class="phase-intro">${esc(phase.intro)}</p>
        <ul class="tasks">${tasks}</ul>
      </section>`;
  }).join('');

  // Значення textarea ставимо властивістю, а не в розмітку, щоб не ламати екранування.
  for (const el of document.querySelectorAll('textarea.note')) {
    el.value = taskState(el.dataset.task).note;
  }
}

function renderStatic() {
  $('#routine').innerHTML = ROUTINE.map((r) => `
    <tr><th>${esc(r.period)}</th><td>${esc(r.what)}</td></tr>`).join('');
  $('#donts').innerHTML = DONTS.map((d) => `<li>${esc(d)}</li>`).join('');
}

function renderBanner() {
  const el = $('#banner');
  if (!state.banner) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = state.banner;
}

function renderControls() {
  $('#entity').value = state.settings.entity;
  $('#deadline').value = state.settings.deadline;
  $('#inspection').value = state.settings.inspectionDate;
  for (const btn of document.querySelectorAll('[data-filter]')) {
    btn.classList.toggle('is-active', btn.dataset.filter === state.filter);
  }
  $('#mode').textContent = store.getMode() === 'supabase' ? 'Supabase' : 'Локально';
  $('#mode').className = `pill ${store.getMode() === 'supabase' ? 'pill-ok' : 'pill-slate'}`;
}

function renderAll() {
  renderControls();
  renderStats();
  renderRisks();
  renderPhases();
  renderBanner();
}

// ---------- events ----------

const noteTimers = new Map();

async function persistTask(id) {
  const { error } = await store.saveTask(id, taskState(id));
  if (error) { state.banner = `Не збереглося в базу: ${error}`; renderBanner(); }
}

async function persistSettings() {
  const { error } = await store.saveSettings(state.settings);
  if (error) { state.banner = `Не збереглося в базу: ${error}`; renderBanner(); }
}

function onCycle(id) {
  const current = taskState(id);
  const next = STATUSES[(STATUSES.indexOf(current.status) + 1) % STATUSES.length];
  state.tasks[id] = { ...current, status: next };
  persistTask(id);
  renderStats();
  renderRisks();
  renderPhases();
}

function onNoteToggle(id) {
  const el = document.querySelector(`textarea.note[data-task="${id}"]`);
  if (!el) return;
  el.hidden = !el.hidden;
  if (!el.hidden) el.focus();
}

function onNoteInput(id, value) {
  state.tasks[id] = { ...taskState(id), note: value };
  clearTimeout(noteTimers.get(id));
  noteTimers.set(id, setTimeout(() => persistTask(id), 600));
}

function bind() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (btn) {
      if (btn.dataset.action === 'cycle') onCycle(btn.dataset.task);
      if (btn.dataset.action === 'note') onNoteToggle(btn.dataset.task);
      return;
    }
    const chip = e.target.closest('[data-filter]');
    if (chip) { state.filter = chip.dataset.filter; renderControls(); renderPhases(); }
  });

  document.addEventListener('input', (e) => {
    if (e.target.matches('textarea.note')) onNoteInput(e.target.dataset.task, e.target.value);
  });

  $('#entity').addEventListener('change', (e) => {
    state.settings = { ...state.settings, entity: e.target.value };
    persistSettings(); renderStats(); renderRisks();
  });
  $('#deadline').addEventListener('change', (e) => {
    state.settings = { ...state.settings, deadline: e.target.value };
    persistSettings(); renderStats();
  });
  $('#inspection').addEventListener('change', (e) => {
    state.settings = { ...state.settings, inspectionDate: e.target.value };
    persistSettings();
  });
  $('#export').addEventListener('click', exportJson);
  $('#print').addEventListener('click', () => window.print());
}

function exportJson() {
  const payload = {
    board: store.boardId,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    tasks: state.tasks,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `vodabox-compliance-${store.boardId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- start ----------

async function main() {
  renderStatic();
  const { error: initError } = await store.init();
  const { tasks, settings, error } = await store.loadAll();
  state.tasks = tasks;
  state.settings = settings;
  state.banner = initError || error;
  bind();
  renderAll();
  setInterval(renderStats, 60_000);
}

main();

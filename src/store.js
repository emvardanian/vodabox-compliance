// Шар збереження. Supabase, якщо є ключі в config.js, інакше localStorage.
// Назовні API однаковий, решта застосунку не знає, який бекенд активний.

import {
  SUPABASE_URL, SUPABASE_ANON_KEY, DEFAULT_BOARD, TABLE_TASKS, TABLE_SETTINGS,
} from './config.js';

const SUPABASE_ESM = 'https://esm.sh/@supabase/supabase-js@2';

export const DEFAULT_SETTINGS = Object.freeze({
  entity: 'fop',
  deadline: '',
  inspectionDate: '',
});

export const boardId = readBoardId();

function readBoardId() {
  const match = /(?:^|[#&])b=([\w-]{1,64})/.exec(window.location.hash);
  return match ? match[1] : DEFAULT_BOARD;
}

const localKey = (suffix) => `vodabox:${boardId}:${suffix}`;

function readLocal(suffix, fallback) {
  try {
    const raw = window.localStorage.getItem(localKey(suffix));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(suffix, value) {
  try {
    window.localStorage.setItem(localKey(suffix), JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage недоступний:', err);
  }
}

let client = null;
let mode = 'local';

export function getMode() {
  return mode;
}

export async function init() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    mode = 'local';
    return { mode, error: null };
  }
  try {
    const { createClient } = await import(SUPABASE_ESM);
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });
    mode = 'supabase';
    return { mode, error: null };
  } catch (err) {
    mode = 'local';
    return { mode, error: `Supabase недоступний, працюю локально: ${err.message}` };
  }
}

export async function loadAll() {
  const local = {
    tasks: readLocal('tasks', {}),
    settings: { ...DEFAULT_SETTINGS, ...readLocal('settings', {}) },
  };
  if (mode !== 'supabase') return { ...local, error: null };

  try {
    const [taskRes, setRes] = await Promise.all([
      client.from(TABLE_TASKS).select('task_id,status,note').eq('board_id', boardId),
      client.from(TABLE_SETTINGS).select('entity,deadline,inspection_date').eq('board_id', boardId).maybeSingle(),
    ]);
    if (taskRes.error) throw taskRes.error;
    if (setRes.error) throw setRes.error;

    const tasks = {};
    for (const row of taskRes.data ?? []) {
      tasks[row.task_id] = { status: row.status ?? 'todo', note: row.note ?? '' };
    }
    const settings = setRes.data
      ? {
        entity: setRes.data.entity ?? DEFAULT_SETTINGS.entity,
        deadline: setRes.data.deadline ?? '',
        inspectionDate: setRes.data.inspection_date ?? '',
      }
      : { ...DEFAULT_SETTINGS };

    writeLocal('tasks', tasks);
    writeLocal('settings', settings);
    return { tasks, settings, error: null };
  } catch (err) {
    return { ...local, error: `Не вдалося прочитати базу, показую локальну копію: ${err.message}` };
  }
}

export async function saveTask(taskId, state) {
  const tasks = readLocal('tasks', {});
  const next = { ...tasks, [taskId]: { status: state.status, note: state.note } };
  writeLocal('tasks', next);
  if (mode !== 'supabase') return { error: null };

  const { error } = await client.from(TABLE_TASKS).upsert({
    board_id: boardId,
    task_id: taskId,
    status: state.status,
    note: state.note,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'board_id,task_id' });
  return { error: error ? error.message : null };
}

export async function saveSettings(settings) {
  writeLocal('settings', settings);
  if (mode !== 'supabase') return { error: null };

  const { error } = await client.from(TABLE_SETTINGS).upsert({
    board_id: boardId,
    entity: settings.entity,
    deadline: settings.deadline || null,
    inspection_date: settings.inspectionDate || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'board_id' });
  return { error: error ? error.message : null };
}

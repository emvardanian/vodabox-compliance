-- Схема для трекера. Виконати в Supabase: SQL Editor -> New query -> Run.
-- Режим доступу: відкрито за посиланням. Anon-роль читає і пише стан завдань.
-- Це свідомий вибір: будь-хто, хто знає адресу сторінки, може змінити статус.
-- Якщо потрібна приватність, замініть політики нижче на перевірку auth.uid().

create table if not exists public.vodabox_task_state (
  board_id   text        not null,
  task_id    text        not null,
  status     text        not null default 'todo',
  note       text        not null default '',
  updated_at timestamptz not null default now(),
  primary key (board_id, task_id),
  constraint vodabox_status_valid check (status in ('todo', 'doing', 'done')),
  constraint vodabox_note_len check (char_length(note) <= 4000),
  constraint vodabox_board_len check (char_length(board_id) between 1 and 64),
  constraint vodabox_task_len check (char_length(task_id) between 1 and 64)
);

create table if not exists public.vodabox_settings (
  board_id        text        primary key,
  entity          text        not null default 'fop',
  deadline        date,
  inspection_date date,
  updated_at      timestamptz not null default now(),
  constraint vodabox_entity_valid check (entity in ('fop', 'tov'))
);

alter table public.vodabox_task_state enable row level security;
alter table public.vodabox_settings  enable row level security;

drop policy if exists vodabox_task_read  on public.vodabox_task_state;
drop policy if exists vodabox_task_write on public.vodabox_task_state;
drop policy if exists vodabox_task_edit  on public.vodabox_task_state;
drop policy if exists vodabox_set_read   on public.vodabox_settings;
drop policy if exists vodabox_set_write  on public.vodabox_settings;
drop policy if exists vodabox_set_edit   on public.vodabox_settings;

create policy vodabox_task_read  on public.vodabox_task_state for select using (true);
create policy vodabox_task_write on public.vodabox_task_state for insert with check (true);
create policy vodabox_task_edit  on public.vodabox_task_state for update using (true) with check (true);

create policy vodabox_set_read   on public.vodabox_settings for select using (true);
create policy vodabox_set_write  on public.vodabox_settings for insert with check (true);
create policy vodabox_set_edit   on public.vodabox_settings for update using (true) with check (true);

-- Видалення навмисно нікому не дозволене: жодної політики for delete немає,
-- тому anon не може стерти прогрес.

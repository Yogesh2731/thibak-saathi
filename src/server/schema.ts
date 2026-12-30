/**
 * Safe to run many times. Workflow fields are columns, because we filter and lock on them.
 * The farmer's papers are one JSON value, because they are always read together.
 */
export const SCHEMA = `
create table if not exists users (
  id text primary key,
  role text not null unique,
  name_mr text not null,
  name_en text not null,
  password_hash text not null
);

create table if not exists applications (
  id text primary key,
  status text not null,
  return_to text,
  due_at timestamptz,
  paused_ms double precision,
  corrected boolean not null default false,
  pre_approved_at timestamptz,
  approved_amount integer,
  version integer not null default 1,
  papers jsonb not null
);

create table if not exists photos (
  id text primary key,
  application_id text not null references applications(id),
  image text not null
);

create table if not exists history (
  id serial primary key,
  application_id text not null references applications(id),
  at timestamptz not null,
  actor_id text references users(id),
  action text not null,
  from_status text not null,
  to_status text not null,
  reason text not null default '',
  details jsonb not null default '{}'
);
create index if not exists history_by_application on history (application_id, id);

create table if not exists ai_answers (
  key text primary key,
  output jsonb not null,
  model text not null,
  at timestamptz not null
);

create table if not exists ai_feedback (
  id serial primary key,
  application_id text not null references applications(id),
  officer_id text not null references users(id),
  is_right boolean not null,
  at timestamptz not null default now()
);

create or replace function refuse_history_change() returns trigger language plpgsql as $$
begin
  raise exception 'history can only be added to';
end $$;

create or replace trigger history_is_append_only
  before update or delete on history
  for each row execute function refuse_history_change();
`;

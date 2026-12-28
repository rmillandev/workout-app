begin;

create table public.workout_entries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  kind text not null check (kind in ('plan', 'active', 'workout', 'run', 'measure')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, id),
  check ((kind = 'plan') = (id = 'plan') and (kind = 'active') = (id = 'active'))
);

alter table public.workout_entries enable row level security;
revoke all on public.workout_entries from public, anon, authenticated;
grant select, insert, update, delete on public.workout_entries to authenticated;

create policy own_entries on public.workout_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;

select relrowsecurity as rls,
       has_table_privilege('anon', 'public.workout_entries', 'select') as anon_read,
       has_table_privilege('authenticated', 'public.workout_entries', 'insert') as can_save
from pg_class where oid = 'public.workout_entries'::regclass;

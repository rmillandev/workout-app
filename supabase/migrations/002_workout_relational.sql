-- Workout | Instalación completa en Supabase (PostgreSQL 15 o superior).
-- Ejecutar una vez en SQL Editor. No requiere el archivo de la versión anterior.
-- Si ya existe workout_entries, se importa y se archiva al final de la transacción.
begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  weight_unit text not null check (weight_unit in ('kg','lb')),
  rest_seconds smallint not null check (rest_seconds between 0 and 900),
  weekly_goal smallint not null check (weekly_goal between 1 and 14)
);

create table public.muscle_groups (
  id smallint primary key,
  name text not null unique
);

-- El catálogo base es compartido y de solo lectura. Cada cuenta añade sus propios ejercicios.
create table public.exercises (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(user_id) on delete cascade,
  muscle_group_id smallint not null references public.muscle_groups(id),
  name text not null check (length(btrim(name)) between 1 and 70),
  unique nulls not distinct (user_id, name)
);
create index exercises_group_idx on public.exercises (muscle_group_id);

insert into public.muscle_groups (id, name) values
  (1, 'Pecho'),
  (2, 'Espalda'),
  (3, 'Piernas'),
  (4, 'Hombros'),
  (5, 'Bíceps'),
  (6, 'Tríceps'),
  (7, 'Abdomen'),
  (8, 'Glúteos'),
  (9, 'Otro');

insert into public.exercises (muscle_group_id, name) values
  (1, 'Press de banca con barra'),
  (1, 'Press inclinado con mancuernas'),
  (1, 'Aperturas en máquina'),
  (1, 'Flexiones'),
  (1, 'Press con mancuernas'),
  (1, 'Cruce de poleas'),
  (2, 'Dominadas'),
  (2, 'Jalón al pecho'),
  (2, 'Remo con barra'),
  (2, 'Remo en polea'),
  (2, 'Pullover en polea'),
  (2, 'Remo con mancuerna'),
  (3, 'Sentadilla con barra'),
  (3, 'Prensa de piernas'),
  (3, 'Peso muerto rumano'),
  (3, 'Extensión de cuádriceps'),
  (3, 'Curl femoral'),
  (3, 'Elevación de talones'),
  (3, 'Zancadas'),
  (3, 'Sentadilla búlgara'),
  (3, 'Peso muerto'),
  (4, 'Press militar'),
  (4, 'Elevaciones laterales'),
  (4, 'Pájaros con mancuernas'),
  (4, 'Face pull'),
  (4, 'Elevaciones frontales'),
  (5, 'Curl con barra'),
  (5, 'Curl martillo'),
  (5, 'Curl inclinado'),
  (5, 'Curl predicador'),
  (6, 'Fondos en paralelas'),
  (6, 'Extensión de tríceps en polea'),
  (6, 'Press francés'),
  (6, 'Extensión sobre la cabeza'),
  (7, 'Crunch en polea'),
  (7, 'Elevación de piernas'),
  (7, 'Crunch abdominal'),
  (7, 'Giros rusos'),
  (8, 'Hip thrust'),
  (8, 'Patada en polea'),
  (8, 'Puente de glúteos'),
  (8, 'Abducción en máquina');

-- Los identificadores de las rutinas admiten las plantillas base-0, base-1, etc.
create table public.routines (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  name text not null check (length(btrim(name)) between 1 and 48),
  cover smallint not null check (cover between 0 and 5),
  position integer not null check (position > 0),
  primary key (user_id, id)
);

create table public.routine_days (
  user_id uuid not null,
  routine_id text not null,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = lunes
  primary key (user_id, routine_id, weekday),
  foreign key (user_id, routine_id) references public.routines(user_id, id) on delete cascade
);

create table public.routine_exercises (
  user_id uuid not null,
  routine_id text not null,
  exercise_id bigint not null references public.exercises(id),
  position integer not null check (position > 0),
  target_sets smallint not null check (target_sets between 1 and 30),
  target_reps smallint not null check (target_reps between 1 and 999),
  primary key (user_id, routine_id, exercise_id),
  unique (user_id, routine_id, position),
  foreign key (user_id, routine_id) references public.routines(user_id, id) on delete cascade
);
create index routine_exercises_exercise_idx on public.routine_exercises (exercise_id);

-- La sesión conserva nombre, unidad y fecha local aunque se cambie o borre la rutina.
create table public.workouts (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id uuid not null,
  routine_id text,
  name text not null check (length(btrim(name)) between 1 and 80),
  workout_date date not null,
  started_at timestamptz not null,
  duration_seconds integer not null,
  weight_unit text not null check (weight_unit in ('kg','lb')),
  status text not null check (status in ('active','completed')),
  rest_until timestamptz,
  notes text not null default '' check (length(notes) <= 1500),
  primary key (user_id, id),
  foreign key (user_id, routine_id) references public.routines(user_id, id)
    on delete set null (routine_id),
  check ((status = 'active' and duration_seconds = 0) or
         (status = 'completed' and duration_seconds > 0 and rest_until is null))
);
create unique index workouts_one_active on public.workouts (user_id) where status = 'active';
create index workouts_history on public.workouts (user_id, workout_date desc, started_at desc);
create index workouts_routine on public.workouts (user_id, routine_id);

create table public.workout_exercises (
  user_id uuid not null,
  workout_id uuid not null,
  exercise_id bigint not null references public.exercises(id),
  position integer not null check (position > 0),
  primary key (user_id, workout_id, exercise_id),
  unique (user_id, workout_id, position),
  foreign key (user_id, workout_id) references public.workouts(user_id, id) on delete cascade
);
create index workout_exercises_history on public.workout_exercises (exercise_id, user_id);

create table public.workout_sets (
  user_id uuid not null,
  workout_id uuid not null,
  exercise_id bigint not null,
  set_number smallint not null check (set_number between 1 and 30),
  weight numeric check (weight between 0 and 9999),
  reps smallint check (reps between 1 and 999),
  completed boolean not null,
  primary key (user_id, workout_id, exercise_id, set_number),
  foreign key (user_id, workout_id, exercise_id)
    references public.workout_exercises(user_id, workout_id, exercise_id) on delete cascade,
  check (not completed or (weight is not null and reps is not null))
);
create index workout_sets_progress on public.workout_sets (user_id, exercise_id, weight desc)
  where completed;

create table public.body_measurements (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id uuid not null,
  measured_on date not null,
  weight numeric not null check (weight between 0.01 and 1500),
  weight_unit text not null check (weight_unit in ('kg','lb')),
  waist_cm numeric check (waist_cm between 0.1 and 500),
  arm_cm numeric check (arm_cm between 0.1 and 500),
  chest_cm numeric check (chest_cm between 0.1 and 500),
  primary key (user_id, id)
);
create index measurements_history on public.body_measurements (user_id, measured_on desc);

create table public.running_sessions (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id uuid not null,
  run_date date not null,
  distance_km numeric not null check (distance_km between 0.01 and 999),
  duration_seconds integer not null check (duration_seconds between 1 and 599999),
  notes text not null default '' check (length(notes) <= 500),
  primary key (user_id, id)
);
create index running_history on public.running_sessions (user_id, run_date desc);

-- RLS en todas las tablas. Las claves compuestas impiden mezclar propietarios.
do $policies$
declare
  t text;
begin
  foreach t in array array[
    'profiles','muscle_groups','exercises','routines','routine_days','routine_exercises',
    'workouts','workout_exercises','workout_sets','body_measurements','running_sessions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    if t in ('muscle_groups','exercises') then continue; end if;
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $policies$;

create policy read_groups on public.muscle_groups for select to authenticated using (true);
create policy read_exercises on public.exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
grant insert on public.exercises to authenticated;
create policy add_exercises on public.exercises for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Una referencia al catálogo solo es válida si el ejercicio también es visible.
create policy visible_exercise on public.routine_exercises as restrictive for all to authenticated
  using (exists (select 1 from public.exercises e where e.id = exercise_id));
create policy visible_exercise on public.workout_exercises as restrictive for all to authenticated
  using (exists (select 1 from public.exercises e where e.id = exercise_id));

-- Cada llamada aplica todos sus cambios o ninguno. JSON solo transporta los datos.
-- SECURITY INVOKER conserva los permisos y las políticas de la cuenta que inicia sesión.
create function public.save_workout_changes(p_user_id uuid, p_changes jsonb)
returns void language plpgsql security invoker set search_path = '' as $save$
declare
  prefs jsonb := p_changes->'profile';
  template jsonb;
  item jsonb;
  block jsonb;
  session_id uuid;
  movement bigint;
  stage text;
  pos integer;
  removed_ids uuid[];
begin
  if p_user_id is null or (auth.uid() is not null and auth.uid() <> p_user_id) then
    raise exception 'Cuenta incorrecta' using errcode = '42501';
  end if;

  if prefs is not null then
    insert into public.profiles (user_id, name, weight_unit, rest_seconds, weekly_goal)
    values (p_user_id, prefs->>'name', prefs->>'unit', (prefs->>'rest')::int, (prefs->>'goal')::int)
    on conflict (user_id) do update set name = excluded.name, weight_unit = excluded.weight_unit,
      rest_seconds = excluded.rest_seconds, weekly_goal = excluded.weekly_goal;
  end if;

  -- Serializa modificaciones simultáneas de una misma cuenta.
  perform 1 from public.profiles where user_id = p_user_id for update;
  if not found then raise exception 'No se encontró el perfil' using errcode = '42501'; end if;

  if p_changes ? 'custom' then
    insert into public.exercises (user_id, name, muscle_group_id)
    select p_user_id, x->>'name', (select id from public.muscle_groups where name = x->>'group')
    from jsonb_array_elements(p_changes->'custom') with ordinality as c(x, ord)
    where not exists (select 1 from public.exercises e where e.name = x->>'name'
      and (e.user_id is null or e.user_id = p_user_id))
    order by ord desc
    on conflict (user_id, name) do nothing;
  end if;

  if p_changes ? 'routines' then
    if jsonb_typeof(p_changes->'routines') <> 'array' then
      raise exception 'Se esperaba una lista de rutinas';
    end if;
    -- Al editar una plantilla se conserva su id y el enlace a las sesiones anteriores.
    delete from public.routines r where r.user_id = p_user_id and not exists (
      select 1 from jsonb_array_elements(p_changes->'routines') t where t->>'id' = r.id
    );
    for template, pos in
      select value, ordinality from jsonb_array_elements(p_changes->'routines') with ordinality
    loop
      insert into public.routines (user_id, id, name, cover, position)
      values (p_user_id, template->>'id', template->>'name', (template->>'cover')::int, pos)
      on conflict (user_id, id) do update set name = excluded.name,
        cover = excluded.cover, position = excluded.position;

      delete from public.routine_days where user_id = p_user_id and routine_id = template->>'id';
      insert into public.routine_days (user_id, routine_id, weekday)
      select p_user_id, template->>'id', d::int from jsonb_array_elements_text(template->'days') d;

      delete from public.routine_exercises where user_id = p_user_id and routine_id = template->>'id';
      insert into public.routine_exercises
        (user_id, routine_id, exercise_id, position, target_sets, target_reps)
      select p_user_id, template->>'id', e.id, ord, (x->>'sets')::int, (x->>'reps')::int
      from jsonb_array_elements(template->'exercises') with ordinality as targets(x,ord)
      left join public.exercises e on e.name = x->>'name' and (e.user_id is null or e.user_id = p_user_id);
      if not found then raise exception 'La rutina debe tener ejercicios'; end if;
    end loop;
  end if;

  if p_changes ? 'removed' then
    removed_ids := array(select value::uuid from jsonb_array_elements_text(p_changes->'removed'));
    delete from public.workouts where user_id = p_user_id and status = 'completed' and id = any(removed_ids);
    delete from public.body_measurements where user_id = p_user_id and id = any(removed_ids);
    delete from public.running_sessions where user_id = p_user_id and id = any(removed_ids);
  end if;

  -- Una clave ausente deja intacto el borrador. Un valor null lo descarta o lo finaliza.
  if p_changes ? 'active' then
    delete from public.workouts where user_id = p_user_id and status = 'active'
      and id is distinct from (p_changes->'active'->>'id')::uuid;
  end if;
  for item, stage in
    select value, 'completed' from jsonb_array_elements(p_changes->'entries')
    union all
    select p_changes->'active', 'active' where jsonb_typeof(p_changes->'active') = 'object'
  loop
    session_id := (item->>'id')::uuid;
    case item->>'kind'
    when 'run' then
      insert into public.running_sessions (user_id, id, run_date, distance_km, duration_seconds, notes)
      values (p_user_id, session_id, (item->>'date')::date, (item->>'km')::numeric,
        (item->>'seconds')::int, coalesce(item->>'notes',''))
      on conflict (user_id, id) do update set run_date = excluded.run_date,
        distance_km = excluded.distance_km, duration_seconds = excluded.duration_seconds, notes = excluded.notes;

    when 'measure' then
      insert into public.body_measurements
        (user_id, id, measured_on, weight, weight_unit, waist_cm, arm_cm, chest_cm)
      values (p_user_id, session_id, (item->>'date')::date, (item->>'weight')::numeric,
        item->>'unit', (item->>'waist')::numeric, (item->>'arm')::numeric, (item->>'chest')::numeric)
      on conflict (user_id, id) do update set measured_on = excluded.measured_on,
        weight = excluded.weight, weight_unit = excluded.weight_unit, waist_cm = excluded.waist_cm,
        arm_cm = excluded.arm_cm, chest_cm = excluded.chest_cm;

    when 'workout' then
      insert into public.workouts as w (user_id, id, routine_id, name, workout_date, started_at,
        duration_seconds, weight_unit, status, rest_until, notes)
      values (p_user_id, session_id,
        (select id from public.routines where user_id = p_user_id and id = item->>'routineId'),
        item->>'name', (item->>'date')::date, to_timestamp((item->>'start')::bigint / 1000.0),
        (item->>'seconds')::int, item->>'unit', stage,
        to_timestamp(nullif((item->>'restUntil')::bigint,0) / 1000.0), coalesce(item->>'notes',''))
      on conflict (user_id, id) do update set routine_id = excluded.routine_id, name = excluded.name,
        workout_date = excluded.workout_date, started_at = excluded.started_at,
        duration_seconds = excluded.duration_seconds, weight_unit = excluded.weight_unit,
        status = excluded.status, rest_until = excluded.rest_until, notes = excluded.notes
      where w.status = 'active' or excluded.status = 'completed';
      if not found then raise exception 'La sesión ya se finalizó'; end if;

      delete from public.workout_exercises where user_id = p_user_id and workout_id = session_id;
      for block, pos in
        select value, ordinality from jsonb_array_elements(item->'exercises') with ordinality
      loop
        select id into strict movement from public.exercises
          where name = block->>'name' and (user_id is null or user_id = p_user_id);
        insert into public.workout_exercises (user_id, workout_id, exercise_id, position)
        values (p_user_id, session_id, movement, pos);

        insert into public.workout_sets
          (user_id, workout_id, exercise_id, set_number, weight, reps, completed)
        select p_user_id, session_id, movement, ord, nullif(s->>'weight','')::numeric,
          nullif(s->>'reps','')::int, (s->>'done')::boolean
        from jsonb_array_elements(block->'sets') with ordinality as sets(s,ord);
        if not found then raise exception 'Un ejercicio debe tener series'; end if;
      end loop;
      if stage = 'completed' and not coalesce((
        select bool_and(completed) from public.workout_sets
        where user_id = p_user_id and workout_id = session_id
      ), false) then
        raise exception 'Una sesión finalizada requiere series completas';
      end if;
    else
      raise exception 'Tipo de registro desconocido';
    end case;
  end loop;
end $save$;

revoke all on function public.save_workout_changes(uuid,jsonb) from public, anon;
grant execute on function public.save_workout_changes(uuid,jsonb) to authenticated;

-- Una lectura consistente para el diario. El orden de los hijos se define en la consulta.
-- El resultado es la respuesta de la API, no una columna persistida.
create function public.load_workout_journal(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $read$
  select jsonb_build_object(
    'profile', to_jsonb(p) - 'user_id',
    'muscle_groups', (select jsonb_agg(g order by g.id) from public.muscle_groups g),
    'exercises', (select jsonb_agg((to_jsonb(e) - 'user_id') ||
        jsonb_build_object('custom', e.user_id is not null) order by e.id)
      from public.exercises e where e.user_id is null or e.user_id = p.user_id),
    'routines', (select jsonb_agg(to_jsonb(r) - 'user_id' order by r.position)
      from public.routines r where r.user_id = p.user_id),
    'routine_days', (select jsonb_agg(to_jsonb(d) - 'user_id' order by d.weekday)
      from public.routine_days d where d.user_id = p.user_id),
    'routine_exercises', (select jsonb_agg(to_jsonb(t) - 'user_id' order by t.position)
      from public.routine_exercises t where t.user_id = p.user_id),
    'workouts', (select jsonb_agg(to_jsonb(w) - 'user_id' order by w.started_at desc)
      from public.workouts w where w.user_id = p.user_id),
    'workout_exercises', (select jsonb_agg(to_jsonb(x) - 'user_id' order by x.position)
      from public.workout_exercises x where x.user_id = p.user_id),
    'workout_sets', (select jsonb_agg(to_jsonb(s) - 'user_id' order by s.set_number)
      from public.workout_sets s where s.user_id = p.user_id),
    'body_measurements', (select jsonb_agg(to_jsonb(m) - 'user_id' order by m.measured_on desc)
      from public.body_measurements m where m.user_id = p.user_id),
    'running_sessions', (select jsonb_agg(to_jsonb(r) - 'user_id' order by r.run_date desc)
      from public.running_sessions r where r.user_id = p.user_id)
  ) from public.profiles p where p.user_id = p_user_id and p.user_id = (select auth.uid());
$read$;

revoke all on function public.load_workout_journal(uuid) from public, anon;
grant execute on function public.load_workout_journal(uuid) to authenticated;

-- Compatibilidad con la primera versión. Solo el propietario de la base ejecuta este bloque.
-- Una fila inválida revierte la transacción completa y conserva la tabla de origen.
do $legacy$
declare
  account record;
begin
  if to_regclass('public.workout_entries') is null then return; end if;
  lock table public.workout_entries in access exclusive mode;
  for account in
    select user_id,
      (jsonb_agg(payload) filter (where kind = 'plan'))->0 as plan,
      (jsonb_agg(payload) filter (where kind = 'active'))->0->'active' as active,
      jsonb_agg(payload) filter (where kind in ('workout','run','measure')) as entries
    from public.workout_entries group by user_id
  loop
    if account.plan is null then raise exception 'Falta el plan de una cuenta anterior'; end if;
    perform public.save_workout_changes(account.user_id, account.plan || jsonb_build_object(
      'active', account.active, 'entries', coalesce(account.entries, '[]'::jsonb)
    ));
  end loop;
  create schema workout_archive;
  revoke all on schema workout_archive from public, anon, authenticated;
  alter table public.workout_entries set schema workout_archive;
  revoke all on workout_archive.workout_entries from public, anon, authenticated;
end $legacy$;

notify pgrst, 'reload schema';
commit;

-- Resultado esperado: 11 filas con rls = true, anon_read = false y account_read = true.
select c.relname as tabla, c.relrowsecurity as rls,
  has_table_privilege('anon', c.oid, 'select') as anon_read,
  has_table_privilege('authenticated', c.oid, 'select') as account_read
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in (
  'profiles','muscle_groups','exercises','routines','routine_days','routine_exercises',
  'workouts','workout_exercises','workout_sets','body_measurements','running_sessions'
) order by c.relname;

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { createClient } from '@supabase/supabase-js'
import { loadRemote, sendRemote } from '../src/services/records.ts'
import {
  catalog,
  groups,
  finish,
  initialJournal,
  startWorkout,
  volume,
} from '../src/utils/workout.ts'
import { initialCache, changes } from '../src/utils/records.ts'
import { decodeJournal } from '../src/services/relational.ts'

const a = '00000000-0000-4000-8000-000000000001'
const b = '00000000-0000-4000-8000-000000000002'
const sql = await readFile(
  new URL('../supabase/migrations/002_workout_relational.sql', import.meta.url),
  'utf8',
)
async function database(t) {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable
      as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated;
  `)
  return db
}
const actAs = (db, user) => db.exec(`set role authenticated; set request.jwt.claim.sub='${user}'`)
const send = (db, user, patch) =>
  db.query('select public.save_workout_changes($1,$2::jsonb)', [user, JSON.stringify(patch)])
const read = async (db, user) =>
  (await db.query('select public.load_workout_journal($1) as data', [user])).rows[0].data
const count = async (db, table) =>
  (await db.query('select count(*)::int as n from public.' + table)).rows[0].n

// El SDK real serializa la petición. Solo se sustituye el transporte HTTP por la base en memoria.
function localClient(db) {
  return createClient('https://local.invalid', 'test-only', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (url, init) => {
        assert.equal(init.method, 'POST')
        const args = JSON.parse(init.body)
        switch (new URL(url).pathname) {
          case '/rest/v1/rpc/load_workout_journal':
            return Response.json(await read(db, args.p_user_id))
          case '/rest/v1/rpc/save_workout_changes':
            await send(db, args.p_user_id, args.p_changes)
            return new Response(null, { status: 204 })
          default:
            throw Error('Petición inesperada')
        }
      },
    },
  })
}

function sample() {
  const j = initialJournal()
  const custom = { name: 'Remo personal', group: 'Espalda' }
  j.plan.custom.push(custom)
  j.plan.routines[0].days.push(6)
  j.plan.routines[0].exercises.unshift({ ...custom, sets: 2, reps: 12 })
  j.active = startWorkout(j, j.plan.routines[0])
  j.active.notes = 'Pausa entre ejercicios'
  j.active.restUntil = j.active.start + 91032
  j.active.exercises[0].sets[0] = { weight: '52.5', reps: '8', done: true }
  j.active.exercises[1].sets[0] = { weight: '0', reps: '15', done: true }
  j.active.exercises[1].sets[1] = { weight: '', reps: '', done: false }
  j.entries = [
    {
      id: crypto.randomUUID(),
      kind: 'run',
      date: '2026-12-11',
      seconds: 1423,
      km: 4.22,
      notes: 'Parque',
    },
    {
      id: crypto.randomUUID(),
      kind: 'measure',
      date: '2026-12-09',
      weight: 70.2,
      unit: 'kg',
      waist: 78.1,
      chest: 95,
      arm: 34,
    },
  ]
  return j
}

test('Instalación nueva, sincronización de las 11 tablas y aislamiento de dos cuentas', async (t) => {
  const db = await database(t)
  const results = await db.exec(sql)
  const checked = results.at(-1).rows
  assert.equal(checked.length, 11)
  assert.ok(checked.every((r) => r.rls && !r.anon_read && r.account_read))
  assert.equal(
    (await db.query("select count(*)::int as n from pg_tables where schemaname='public'")).rows[0]
      .n,
    11,
  )
  assert.equal(
    (
      await db.query(
        "select count(*)::int as n from information_schema.columns where table_schema='public' and data_type in ('json','jsonb')",
      )
    ).rows[0].n,
    0,
  )
  await db.exec('set role anon')
  await assert.rejects(read(db, a), { code: '42501' })
  await assert.rejects(send(db, a, {}), { code: '42501' })
  await actAs(db, a)
  const client = localClient(db)
  assert.equal(await loadRemote(client, a), null)
  const journal = sample()
  const first = changes(initialCache(journal))
  await sendRemote(client, a, initialCache(journal))
  await send(db, a, first)
  const data = await read(db, a)
  const loaded = await loadRemote(client, a)
  assert.deepEqual(loaded, {
    ...journal,
    plan: { ...journal.plan, library: { groups, exercises: catalog } },
  })
  assert.equal(await count(db, 'workout_sets'), 22)
  assert.equal(await count(db, 'routine_exercises'), 31)
  assert.equal(await count(db, 'exercises'), 43)
  const active = journal.active
  const privateId = data.exercises.find((e) => e.custom).id
  const invalid = structuredClone(active)
  invalid.exercises[0].sets[0].reps = '-1'
  await assert.rejects(
    send(db, a, { active: invalid, profile: { ...journal.plan.profile, name: 'Cambio parcial' } }),
    { code: '23514' },
  )
  assert.deepEqual(await read(db, a), data, 'La transacción inválida se debe revertir completa')
  await assert.rejects(
    db.query(
      `insert into public.workouts
    (user_id,id,workout_date,started_at,name,weight_unit,status,duration_seconds)
    values($1,$2,current_date,now(),'Otro','kg','active',0)`,
      [a, crypto.randomUUID()],
    ),
    { code: '23505' },
  )

  await actAs(db, b)
  assert.equal(await read(db, a), null)
  for (const { tabla } of checked) {
    assert.equal(
      await count(db, tabla),
      tabla === 'muscle_groups' ? 9 : tabla === 'exercises' ? 42 : 0,
    )
  }
  await assert.rejects(send(db, a, first), { code: '42501' })
  await assert.rejects(db.query('delete from public.exercises'), { code: '42501' })
  await assert.rejects(db.query('update public.muscle_groups set name=$1', ['Otro grupo']), {
    code: '42501',
  })
  await assert.rejects(
    db.query("insert into public.exercises(name,muscle_group_id) values('Invasión',1)"),
    { code: '42501' },
  )
  const other = initialJournal('Otra cuenta')
  other.active = startWorkout(other)
  await send(db, b, changes(initialCache(other)))
  await assert.rejects(
    db.query("insert into public.routine_exercises values($1,'base-0',$2,11,4,8)", [b, privateId]),
    { code: '42501' },
  )
  await assert.rejects(
    db.query('insert into public.workout_exercises values($1,$2,$3,1)', [
      b,
      other.active.id,
      privateId,
    ]),
    { code: '42501' },
  )
  await assert.rejects(
    db.query('insert into public.workout_exercises values($1,$2,1,1)', [b, active.id]),
    { code: '23503' },
  )
  assert.equal(
    (await db.query('delete from public.workouts where user_id=$1', [a])).affectedRows,
    0,
  )
  assert.equal(
    (await db.query("update public.profiles set name='Ajeno' where user_id=$1", [a])).affectedRows,
    0,
  )
  await actAs(db, a)
  assert.deepEqual(await read(db, a), data)
  const done = finish(active, active.start + 61900)
  await sendRemote(client, a, {
    journal: { ...journal, active: null, entries: [done, ...journal.entries] },
    pending: ['active', done.id],
  })
  await send(db, a, { entries: [done], active: null })
  assert.equal(await count(db, 'workouts'), 1)
  assert.equal(await count(db, 'workout_sets'), 2)
  assert.equal(await count(db, 'workout_exercises'), 2)
  await send(db, a, { routines: [], removed: [journal.entries[0].id] })
  const after = decodeJournal(await read(db, a))
  assert.equal(after.active, null)
  assert.equal(after.entries.length, 2)
  const saved = after.entries.find((e) => e.kind === 'workout')
  assert.equal(saved.routineId, undefined)
  assert.equal(saved.name, done.name)
  assert.equal(volume(saved), 420)
  assert.equal(await count(db, 'routine_exercises'), 0)
  assert.equal(await count(db, 'routine_days'), 0)
  await send(db, a, { removed: [done.id, journal.entries[1].id] })
  for (const table of [
    'workouts',
    'workout_exercises',
    'workout_sets',
    'running_sessions',
    'body_measurements',
  ])
    assert.equal(await count(db, table), 0)
  await actAs(db, b)
  assert.equal(await count(db, 'workouts'), 1)
  await db.exec('reset role')
  await db.query('delete from auth.users where id=$1', [b])
  assert.equal(await count(db, 'workouts'), 0)
})

test('La instalación sobre la versión anterior conserva los datos y archiva el original', async (t) => {
  const db = await database(t)
  await db.exec(await readFile(new URL('./fixtures/001_workout.sql', import.meta.url), 'utf8'))
  const j = sample()
  const old = startWorkout(j, j.plan.routines[1])
  old.exercises[0].sets[0] = { weight: '80', reps: '6', done: true }
  j.entries.unshift(finish(old, old.start + 81000))
  for (const [id, kind, value] of [
    ['plan', 'plan', j.plan],
    ['active', 'active', { active: j.active }],
    ...j.entries.map((e) => [e.id, e.kind, e]),
  ]) {
    await db.query('insert into public.workout_entries values($1,$2,$3,$4::jsonb)', [
      a,
      id,
      kind,
      JSON.stringify(value),
    ])
  }
  await db.exec(sql)
  assert.equal(
    (await db.query("select to_regclass('public.workout_entries') as old")).rows[0].old,
    null,
  )
  assert.equal(
    (await db.query('select count(*)::int as n from workout_archive.workout_entries')).rows[0].n,
    5,
  )
  await actAs(db, a)
  await assert.rejects(db.query('select * from workout_archive.workout_entries'), { code: '42501' })
  const loaded = decodeJournal(await read(db, a))
  assert.deepEqual(loaded, { ...j, plan: { ...j.plan, library: { groups, exercises: catalog } } })
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('PostgreSQL local · migración, RLS, propiedad y escritura de sesiones', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  const a = '00000000-0000-4000-8000-000000000001'
  const b = '00000000-0000-4000-8000-000000000002'
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable
      as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
    grant usage on schema auth to authenticated;
  `)
  const sql = await readFile(
    new URL('../supabase/migrations/001_workout.sql', import.meta.url),
    'utf8',
  )
  const results = await db.exec(sql)
  assert.deepEqual(results.at(-1).rows[0], { rls: true, anon_read: false, can_save: true })
  await db.exec('set role anon')
  await assert.rejects(db.query('select * from workout_entries'), { code: '42501' })
  await db.exec(`set role authenticated; set request.jwt.claim.sub='${a}'`)
  await db.exec(
    "insert into workout_entries (id,kind,payload) values ('plan','plan','{}'),('active','active','{}')",
  )
  await db.exec(
    `insert into workout_entries (id,kind,payload) values ('active','active','{"active":null}'),('id1','workout','{}') on conflict (user_id,id) do update set payload=excluded.payload`,
  )
  assert.equal((await db.query('select id from workout_entries')).rows.length, 3)
  await db.exec(`set request.jwt.claim.sub='${b}'`)
  assert.equal((await db.query('select * from workout_entries')).rows.length, 0)
  assert.equal((await db.query("update workout_entries set payload='{}'")).affectedRows, 0)
  assert.equal((await db.query('delete from workout_entries')).affectedRows, 0)
  await assert.rejects(db.query("insert into workout_entries values ($1,'x','run','{}')", [a]), {
    code: '42501',
  })
  await db.exec("insert into workout_entries (id,kind,payload) values ('plan','plan','{}')")
  assert.equal((await db.query('delete from workout_entries')).affectedRows, 1)
})

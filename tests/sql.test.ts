// The sql`` tag: values become parameters, fragments carry theirs along.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { empty, insertValues, join, raw, set, sql } from '../backend/sql.ts';

test('values become parameters, in order', () => {
  const q = sql`SELECT * FROM entries WHERE id = ${7} AND memo = ${"it's"}`;
  assert.equal(q.text, 'SELECT * FROM entries WHERE id = ? AND memo = ?');
  assert.deepEqual(q.values, [7, "it's"]);
});

test('undefined is bound as NULL', () => {
  assert.deepEqual(sql`x = ${undefined}`.values, [null]);
});

test('fragments nest and bring their values', () => {
  const where = [sql`a = ${1}`, sql`b = ${2}`];
  const q = sql`SELECT * FROM t ${sql`WHERE ${join(where, ' AND ')}`} LIMIT ${10}`;
  assert.equal(q.text, 'SELECT * FROM t WHERE a = ? AND b = ? LIMIT ?');
  assert.deepEqual(q.values, [1, 2, 10]);
  assert.equal(sql`SELECT 1 ${empty}`.text, 'SELECT 1 ');
});

test('join lists values for IN, and raw text goes in as is', () => {
  const q = sql`SELECT * FROM ${raw('entries')} WHERE id IN (${join([1, 2, 3])})`;
  assert.equal(q.text, 'SELECT * FROM entries WHERE id IN (?, ?, ?)');
  assert.deepEqual(q.values, [1, 2, 3]);
  assert.equal(join([]).text, '');
});

test('set and insertValues write rows of columns', () => {
  const row = { name: 'Telstra', tax_rate_id: null };
  const u = sql`UPDATE contacts SET ${set(row)} WHERE id = ${4}`;
  assert.equal(u.text, 'UPDATE contacts SET name = ?, tax_rate_id = ? WHERE id = ?');
  assert.deepEqual(u.values, ['Telstra', null, 4]);
  const i = sql`INSERT INTO contacts ${insertValues(row)}`;
  assert.equal(i.text, 'INSERT INTO contacts (name, tax_rate_id) VALUES (?, ?)');
  assert.deepEqual(i.values, ['Telstra', null]);
  assert.throws(() => set({ 'name; DROP TABLE x': 1 }), /isn't a column name/);
});

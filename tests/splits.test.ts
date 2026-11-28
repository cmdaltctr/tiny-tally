// Split transactions: one payment spread over several categories (a phone
// bill: mobiles on one, internet on another). The bank sees one payment; the
// reports see each line in its own category, with its own tax.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeApp } from './support/app.ts';
import { makeBooks } from './support/books.ts';
import { all, getBooks, one } from '../backend/db.ts';
import { api } from '../backend/main.ts';
import { deleteEntry, listEntries, listSplits, saveEntry, type EntryInput } from '../backend/entries.ts';
import { basReport, profitAndLoss } from '../backend/reports.ts';
import { journal, trialBalance } from '../backend/ledger.ts';
import { rowHistory } from '../backend/changelog.ts';
import { runSchedules, saveSchedule } from '../backend/schedules.ts';

const cat = (name: string) => one<{ id: number }>(getBooks().db, 'SELECT id FROM categories WHERE name = ?', name)!.id;
const bank = () => one<{ id: number }>(getBooks().db, "SELECT id FROM accounts WHERE kind = 'bank' ORDER BY id LIMIT 1")!.id;
const AU = { country: 'AU', fiscalYearStart: '07-01', taxEnabled: true, taxRatePpm: 100_000 } as const;

/** The phone bill: $151.30 of mobiles and $125 of internet. */
const phoneBill = (extra: Partial<EntryInput> = {}) => saveEntry({
  date: '2026-08-10', kind: 'expense', amount: 27_630, accountId: bank(), memo: 'Telstra',
  splits: [
    { categoryId: cat('Utilities'), amount: 15_130, memo: 'mobiles' },
    { categoryId: cat('Software & Subscriptions'), amount: 12_500, memo: 'NBN' },
  ],
  ...extra,
});

test('a split payment is one row at the bank and a line per category in the reports', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    const id = phoneBill();
    const [row] = listEntries({}).rows as any[];
    assert.equal(row.id, id);
    assert.equal(row.categoryId, null);
    assert.equal(row.splitCount, 2);
    assert.equal(row.categoryName, 'Utilities, Software & Subscriptions');
    // GST worked out on each line (13.75 + 11.36), totalled on the entry.
    assert.equal(row.taxAmount, 1_375 + 1_136);
    assert.deepEqual(listSplits(id).map((l: any) => [l.categoryName, l.amount, l.taxCode, l.taxAmount, l.memo]), [
      ['Utilities', 15_130, 'GST', 1_375, 'mobiles'],
      ['Software & Subscriptions', 12_500, 'GST', 1_136, 'NBN'],
    ]);

    const reg = listEntries({ accountId: bank() });
    assert.deepEqual([reg.total, reg.outflow], [1, 27_630]);

    const pl = profitAndLoss({ from: '2026-07-01', to: '2027-06-30', basis: 'cash' });
    const expense = Object.fromEntries(pl.expense.map((r: any) => [r.name, r.total]));
    assert.deepEqual(expense, { Utilities: 15_130 - 1_375, 'Software & Subscriptions': 12_500 - 1_136 });

    const bas = basReport({ from: '2026-07-01', to: '2026-09-30', basis: 'cash' }).figures;
    assert.deepEqual([bas.G11, bas['1B']], [27_630, 2_511]);

    const tb = trialBalance('2027-06-30');
    assert.equal(tb.debit, tb.credit);
    // The journal debits each category, and the line's memo goes with it.
    const lines = journal({ to: '2027-06-30' }).lines.filter((l: any) => l.ref === `T${id}`);
    assert.equal(lines.length, 4);
    assert.ok(lines.some((l: any) => l.memo === 'Telstra · mobiles' && l.amount === 15_130 - 1_375));
    assert.ok(lines.some((l: any) => l.memo === 'Telstra · NBN' && l.amount === 12_500 - 1_136));
  });
  b.close();
});

test('a split shows under each of its categories, and search finds its lines', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    const id = phoneBill();
    saveEntry({ date: '2026-08-11', kind: 'expense', amount: 1_000, accountId: bank(), categoryId: cat('Rent') });
    assert.deepEqual(listEntries({ categoryId: cat('Utilities') }).rows.map((r: any) => r.id), [id]);
    assert.deepEqual(listEntries({ categoryId: cat('Software & Subscriptions'), accountId: bank() }).rows.map((r: any) => r.id), [id]);
    assert.deepEqual(listEntries({ categoryId: cat('Rent') }).rows.map((r: any) => r.id), [id + 1]);
    assert.deepEqual(listEntries({ q: 'NBN' }).rows.map((r: any) => r.id), [id]);
    assert.deepEqual(listEntries({ q: 'software', accountId: bank() }).rows.map((r: any) => r.id), [id]);
  });
  b.close();
});

test('each line has its own tax code, and a hand-entered amount is kept', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    const id = saveEntry({
      date: '2026-08-10', kind: 'expense', amount: 11_500, accountId: bank(),
      splits: [
        { categoryId: cat('Office Supplies'), amount: 11_000, taxAmount: 999 },
        { categoryId: cat('Bank Fees'), amount: 500 }, // input-taxed (FRE)
      ],
    });
    assert.deepEqual(listSplits(id).map((l: any) => [l.taxCode, l.taxAmount]), [['GST', 999], ['FRE', 0]]);
    const bas = basReport({ from: '2026-07-01', to: '2026-09-30', basis: 'cash' }).figures;
    assert.equal(bas['1B'], 999);
  });
  b.close();
});

test("lines have to add up, be on the money's side, and can't be a refund", async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    assert.throws(() => phoneBill({ amount: 27_000 }), /don't add up/);
    assert.throws(() => phoneBill({ refund: true }), /can't be a refund/);
    assert.throws(() => phoneBill({ kind: 'income' }), /is an expense category/);
    assert.throws(() => saveEntry({
      date: '2026-08-10', kind: 'expense', amount: 1_000, accountId: bank(),
      splits: [{ categoryId: cat('Rent'), amount: 1_000 }, { categoryId: cat('Utilities'), amount: 0 }],
    }), /greater than zero/);
    assert.equal(one<{ n: number }>(getBooks().db, 'SELECT COUNT(*) AS n FROM entries')!.n, 0);
  });
  b.close();
});

test('one line left is a plain transaction on that category', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    const id = saveEntry({
      date: '2026-08-10', kind: 'expense', amount: 2_200, accountId: bank(),
      splits: [{ categoryId: cat('Rent'), amount: 2_200, memo: 'Desk' }],
    });
    const e = one<any>(getBooks().db, 'SELECT * FROM entries WHERE id = ?', id);
    assert.deepEqual([e.category_id, e.tax_amount, e.memo], [cat('Rent'), 200, 'Desk']);
    assert.equal(listSplits(id).length, 0);
  });
  b.close();
});

test('editing a split rewrites its lines in place, and unsplitting or deleting clears them', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    const id = phoneBill();
    const before = all<{ id: number }>(getBooks().db, 'SELECT id FROM entry_splits ORDER BY id').map((r) => r.id);
    phoneBill({
      id, amount: 30_000, splits: [
        { categoryId: cat('Utilities'), amount: 15_000 },
        { categoryId: cat('Software & Subscriptions'), amount: 10_000 },
        { categoryId: cat('Office Supplies'), amount: 5_000 },
      ],
    });
    const after = all<{ id: number }>(getBooks().db, 'SELECT id FROM entry_splits ORDER BY id').map((r) => r.id);
    assert.deepEqual(after.slice(0, 2), before);
    assert.equal(after.length, 3);

    // The change log shows the lines with the transaction.
    const history = rowHistory({ table: 'entries', id });
    assert.ok(history.some((h: any) => h.tableName === 'entry_splits' && h.action === 'update'));

    saveEntry({ id, date: '2026-08-10', kind: 'expense', amount: 30_000, accountId: bank(), categoryId: cat('Rent') });
    assert.equal(listSplits(id).length, 0);
    assert.equal(listEntries({}).rows[0].categoryName, 'Rent');

    const again = phoneBill();
    deleteEntry(again);
    assert.equal(one<{ n: number }>(getBooks().db, 'SELECT COUNT(*) AS n FROM entry_splits')!.n, 0);
  });
  b.close();
});

test('a recurring split creates split transactions', async () => {
  const b = await makeBooks(AU);
  b.run(() => {
    saveSchedule({
      kind: 'entry', name: 'Telstra', frequency: 'monthly', startDate: '2026-08-10',
      payload: {
        kind: 'expense', amount: 27_630, accountId: bank(), memo: 'Telstra',
        splits: [
          { categoryId: cat('Utilities'), amount: 15_130, memo: 'mobiles' },
          { categoryId: cat('Software & Subscriptions'), amount: 12_500, memo: 'NBN' },
        ],
      },
    });
    const { created, failed } = runSchedules('2026-09-15');
    assert.deepEqual(failed, []);
    assert.equal(created.length, 2);
    for (const c of created) assert.deepEqual(listSplits(c.id).map((l: any) => l.amount), [15_130, 12_500]);
  });
  b.close();
});

test("a category used on a split line counts as used, and can't change sides", async () => {
  fakeApp();
  const b = await makeBooks(AU);
  const call = (name: string, params: unknown) => api[name](params, null as any, { window: b.win } as any) as Promise<any>;
  b.run(() => phoneBill());
  const list = await call('categories.list', {});
  assert.equal(list.find((c: any) => c.name === 'Utilities').uses, 1);
  await assert.rejects(call('categories.save', { id: b.run(() => cat('Utilities')), name: 'Utilities', kind: 'income' }), /stays an expense category/);
  b.close();
});

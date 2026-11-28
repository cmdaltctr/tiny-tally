// SQL as a tagged template: values go where they're used, and are always bound
// as parameters, never pasted into the text.
//
//   one(db, sql`SELECT * FROM entries WHERE id = ${id} AND kind = ${kind}`)
//
// A fragment can go inside another and brings its values with it, so a WHERE
// clause can be built up in pieces:
//
//   const parts = [sql`e.kind = ${kind}`, sql`e.date >= ${from}`];
//   sql`SELECT * FROM entries e ${parts.length ? sql`WHERE ${join(parts, ' AND ')}` : empty}`
//
// Table and column names can't be parameters; raw() puts trusted text in as is.

export class Sql {
  readonly text: string;
  readonly values: unknown[];
  constructor(text: string, values: unknown[]) {
    this.text = text;
    this.values = values;
  }
}

/** Plain SQL with no values (a fragment, or a name the code itself chose). Never pass it user input. */
export function raw(text: string) {
  return new Sql(text, []);
}

/** Nothing: for a clause that may be left out. */
export const empty = raw('');

/**
 * Fragments or values joined with a separator: `IN (${join(ids)})`, or
 * conditions joined with ' AND '. An empty list joins to nothing, so check
 * before writing `IN ()`.
 */
export function join(items: unknown[], separator = ', ') {
  return items.reduce<Sql>((acc, item, i) => sql(['', i ? separator : '', ''], acc, item), empty);
}

/**
 * The template tag. `undefined` is bound as NULL: tjs:sqlite doesn't treat an
 * undefined parameter as NULL the way node's sqlite does.
 */
export function sql(strings: readonly string[], ...values: unknown[]): Sql {
  let text = strings[0];
  const out: unknown[] = [];
  values.forEach((v, i) => {
    if (v instanceof Sql) {
      text += v.text;
      out.push(...v.values);
    } else {
      text += '?';
      out.push(v === undefined ? null : v);
    }
    text += strings[i + 1];
  });
  return new Sql(text, out);
}

/** Column names come from the code, never from input; anything else is a mistake. */
const COLUMN = /^[a-z_][a-z0-9_]*$/;
function columns(row: Record<string, unknown>) {
  const keys = Object.keys(row);
  for (const k of keys) if (!COLUMN.test(k)) throw new Error(`Internal error: “${k}” isn't a column name.`);
  return keys;
}

/** `a = ?, b = ?` from a row of column values: `UPDATE t SET ${set(row)} WHERE …`. */
export function set(row: Record<string, unknown>) {
  return join(columns(row).map((k) => sql`${raw(k)} = ${row[k]}`));
}

/** `(a, b) VALUES (?, ?)` from a row of column values: `INSERT INTO t ${insertValues(row)}`. */
export function insertValues(row: Record<string, unknown>) {
  const keys = columns(row);
  return sql`(${raw(keys.join(', '))}) VALUES (${join(keys.map((k) => row[k]))})`;
}

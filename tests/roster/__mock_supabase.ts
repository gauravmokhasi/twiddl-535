/**
 * Minimal mock of the Supabase service client used by roster services.
 * Supports the chained API: from(table).select/insert/update(...).eq(...).
 * Each from() returns an isolated QueryBuilder so concurrent chains
 * (Promise.all of several queries) do not clobber each other.
 * Records all calls for assertion.
 */

export type MockCall = {
  table: string;
  method: "select" | "insert" | "update" | "upsert";
  args: any[];
  filters: Array<{ type: "eq"; column: string; value: unknown }>;
  order?: { column: string; ascending: boolean };
  limit?: number;
  insertedRow?: any;
};

export class MockSupabase {
  calls: MockCall[] = [];
  data: Map<string, any[]> = new Map();
  overrides: Map<string, any> = new Map();

  setTable(table: string, rows: any[]) {
    this.data.set(table, rows);
  }

  setOverride(table: string, value: any) {
    this.overrides.set(table, value);
  }

  clearCalls() {
    this.calls = [];
    this.data.clear();
    this.overrides.clear();
  }

  from(table: string) {
    return new MockQueryBuilder(this, table);
  }
}

class MockQueryBuilder {
  private call: MockCall;
  private done = false;

  constructor(private db: MockSupabase, table: string) {
    this.call = { table, method: "select", args: [], filters: [] };
  }

  upsert(row: any, _opts?: any) {
    this.call.method = "upsert";
    this.call.args.push(row);
    this.call.insertedRow = row;
    return this;
  }

  insert(row: any) {
    this.call.method = "insert";
    this.call.args.push(row);
    this.call.insertedRow = row;
    return this;
  }

  select(columns = "*") {
    this.call.method = "select";
    this.call.args.push(columns);
    return this;
  }

  update(row: any) {
    this.call.method = "update";
    this.call.args.push(row);
    return this;
  }

  eq(column: string, value: unknown) {
    this.call.filters.push({ type: "eq", column, value });
    return this;
  }

  order(column: string, opts: { ascending: boolean } = { ascending: true }) {
    this.call.order = { column, ascending: opts.ascending };
    return this;
  }

  limit(n: number) {
    this.call.limit = n;
    return this;
  }

  private resolve(): { data: any; error: any } {
    if (this.done) throw new Error("Mock query already resolved");
    this.done = true;
    this.db.calls.push(this.call);

    const call = this.call;

    // Insert/upsert always returns the inserted row (overrides apply to reads).
    if (call.insertedRow) {
      const data = { ...call.insertedRow, id: call.insertedRow.id ?? "mock-id-" + Math.random() };
      return { data, error: null };
    }

    if (this.db.overrides.has(call.table)) {
      const ov = this.db.overrides.get(call.table);
      this.db.overrides.delete(call.table);
      return { data: ov, error: null };
    }

    let rows = this.db.data.get(call.table) ?? [];
    for (const f of call.filters) {
      rows = rows.filter((r) => r[f.column] === f.value);
    }
    if (call.order) {
      rows.sort((a, b) => {
        const av = a[call.order!.column];
        const bv = b[call.order!.column];
        if (av < bv) return call.order!.ascending ? -1 : 1;
        if (av > bv) return call.order!.ascending ? 1 : -1;
        return 0;
      });
    }
    if (call.limit) rows = rows.slice(0, call.limit);
    return { data: rows, error: null };
  }

  async maybeSingle() {
    const res = this.resolve();
    const data = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
    return { data, error: data ? null : { message: "No rows" } };
  }

  async single() {
    const res = this.resolve();
    let data = res.data;
    if (Array.isArray(data)) data = data[0] ?? null;
    return { data, error: data ? null : { message: "No rows" } };
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?:
      | ((value: { data: any; error: any }) => TResult1 | PromiseLike<TResult1>)
      | undefined
      | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null
  ): PromiseLike<TResult1 | TResult2> {
    const res = this.resolve();
    return (async () => {
      return onfulfilled ? onfulfilled(res) : res;
    })().then(onfulfilled as any, onrejected as any);
  }

  catch(onrejected?: (reason: any) => any) {
    return this.then(undefined, onrejected);
  }
}

export function createMockSupabase() {
  return new MockSupabase();
}

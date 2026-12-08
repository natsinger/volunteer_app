// A stand-in for the Supabase client: every query chain resolves to the rows
// set for its table (or the queued results for it), and auth is controllable.
import { vi } from 'vitest';

type Result = { data: unknown; error: { message: string } | null };

export const createSupabaseMock = () => {
  const tables: Record<string, unknown[]> = {};
  const queued: Record<string, Result[]> = {};
  const calls: Array<{ table: string; ops: string[] }> = [];
  let session: object | null = { user: { id: 'admin-user' } };

  const chain = (table: string) => {
    const call = { table, ops: [] as string[] };
    calls.push(call);
    const resolve = (): Promise<Result> =>
      Promise.resolve(queued[table]?.length ? queued[table].shift()! : { data: tables[table] ?? [], error: null });
    const proxy: unknown = new Proxy(() => undefined, {
      get(_target, prop) {
        if (prop === 'then') return (ok: (r: Result) => unknown, fail: (e: unknown) => unknown) => resolve().then(ok, fail);
        return (..._args: unknown[]) => {
          call.ops.push(String(prop));
          return proxy;
        };
      },
    });
    return proxy;
  };

  const client = {
    from: vi.fn((table: string) => chain(table)),
    auth: {
      getSession: vi.fn(async () => ({ data: { session }, error: null })),
      getUser: vi.fn(async () => ({ data: { user: session ? { id: 'admin-user' } : null }, error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => undefined } } })),
    },
    functions: { invoke: vi.fn(async () => ({ data: {}, error: null })) },
    storage: { from: vi.fn() },
  };

  return {
    client,
    calls,
    setTable: (table: string, rows: unknown[]) => { tables[table] = rows; },
    queue: (table: string, ...results: Result[]) => { (queued[table] ??= []).push(...results); },
    setSession: (s: object | null) => { session = s; },
    reset: () => {
      for (const k of Object.keys(tables)) delete tables[k];
      for (const k of Object.keys(queued)) delete queued[k];
      calls.length = 0;
      session = { user: { id: 'admin-user' } };
    },
  };
};

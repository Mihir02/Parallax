import { ExecutedResponse, RequestSpec, emptyKeyValue } from '../../types/request';
import { EnvironmentEntity } from '../../types/environment';

export interface TestResult {
  name: string;
  passed: boolean;
  error: string | null;
}

export interface PreRequestOutcome {
  /** The (possibly modified) request that should actually be sent. */
  spec: RequestSpec;
  /** pm.environment.set(...) values to persist back to the environment. */
  envUpdates: Record<string, string>;
  /** Console output captured from the script. */
  logs: string[];
  /** Fatal script error; the send should be aborted when set. */
  error: string | null;
}

export interface TestOutcome {
  results: TestResult[];
  envUpdates: Record<string, string>;
  logs: string[];
  error: string | null;
}

const stringify = (v: unknown): string => {
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
};

/**
 * A pragmatic subset of Chai's `expect`, enough for typical Postman tests:
 * equal / eql / include / property / above / below / oneOf / match / lengthOf
 * plus the `ok` / `true` / `false` / `null` / `undefined` assertion getters,
 * all negatable via `.not`.
 */
class Expectation {
  constructor(
    private actual: unknown,
    private negated = false
  ) {}

  private assert(pass: boolean, message: string) {
    const failed = this.negated ? pass : !pass;
    if (failed) {
      throw new Error(this.negated ? message.replace(' to ', ' not to ') : message);
    }
  }

  get to() {
    return this;
  }
  get be() {
    return this;
  }
  get been() {
    return this;
  }
  get is() {
    return this;
  }
  get that() {
    return this;
  }
  get and() {
    return this;
  }
  get have() {
    return this;
  }
  get with() {
    return this;
  }
  get deep() {
    return this;
  }
  get not() {
    return new Expectation(this.actual, !this.negated);
  }

  get ok() {
    this.assert(Boolean(this.actual), `expected ${stringify(this.actual)} to be truthy`);
    return this;
  }
  get true() {
    this.assert(this.actual === true, `expected ${stringify(this.actual)} to be true`);
    return this;
  }
  get false() {
    this.assert(this.actual === false, `expected ${stringify(this.actual)} to be false`);
    return this;
  }
  get null() {
    this.assert(this.actual === null, `expected ${stringify(this.actual)} to be null`);
    return this;
  }
  get undefined() {
    this.assert(this.actual === undefined, `expected ${stringify(this.actual)} to be undefined`);
    return this;
  }

  equal(expected: unknown) {
    this.assert(
      this.actual === expected,
      `expected ${stringify(this.actual)} to equal ${stringify(expected)}`
    );
    return this;
  }
  eql(expected: unknown) {
    this.assert(
      JSON.stringify(this.actual) === JSON.stringify(expected),
      `expected ${stringify(this.actual)} to deeply equal ${stringify(expected)}`
    );
    return this;
  }
  include(needle: unknown) {
    const a = this.actual;
    let pass = false;
    if (typeof a === 'string') pass = a.includes(String(needle));
    else if (Array.isArray(a)) pass = a.some((x) => JSON.stringify(x) === JSON.stringify(needle));
    this.assert(pass, `expected ${stringify(a)} to include ${stringify(needle)}`);
    return this;
  }
  property(name: string, value?: unknown) {
    const obj = this.actual as Record<string, unknown> | null;
    const has = obj !== null && typeof obj === 'object' && name in obj;
    if (arguments.length > 1) {
      this.assert(
        has && obj![name] === value,
        `expected object to have property "${name}" equal to ${stringify(value)}`
      );
    } else {
      this.assert(has, `expected object to have property "${name}"`);
    }
    return this;
  }
  above(n: number) {
    this.assert(
      typeof this.actual === 'number' && this.actual > n,
      `expected ${stringify(this.actual)} to be above ${n}`
    );
    return this;
  }
  below(n: number) {
    this.assert(
      typeof this.actual === 'number' && this.actual < n,
      `expected ${stringify(this.actual)} to be below ${n}`
    );
    return this;
  }
  least(n: number) {
    this.assert(
      typeof this.actual === 'number' && this.actual >= n,
      `expected ${stringify(this.actual)} to be at least ${n}`
    );
    return this;
  }
  most(n: number) {
    this.assert(
      typeof this.actual === 'number' && this.actual <= n,
      `expected ${stringify(this.actual)} to be at most ${n}`
    );
    return this;
  }
  oneOf(list: unknown[]) {
    this.assert(
      Array.isArray(list) && list.includes(this.actual),
      `expected ${stringify(this.actual)} to be one of ${stringify(list)}`
    );
    return this;
  }
  match(re: RegExp) {
    this.assert(
      typeof this.actual === 'string' && re.test(this.actual),
      `expected "${stringify(this.actual)}" to match ${re}`
    );
    return this;
  }
  lengthOf(n: number) {
    const len = (this.actual as { length?: number } | null)?.length;
    this.assert(len === n, `expected length ${len} to equal ${n}`);
    return this;
  }
}

interface PmContext {
  spec: RequestSpec;
  env: EnvironmentEntity | null;
  envUpdates: Record<string, string>;
  logs: string[];
  results: TestResult[];
  response?: ExecutedResponse;
}

/** Build the `pm` object the scripts see. Mutations land on ctx.spec. */
function makePm(ctx: PmContext) {
  const envVars: Record<string, string> = Object.fromEntries(
    (ctx.env?.variables ?? []).filter((v) => v.enabled).map((v) => [v.key, v.value])
  );

  const upsertHeader = (key: string, value: string) => {
    const existing = ctx.spec.headers.find(
      (h) => h.key.toLowerCase() === key.toLowerCase()
    );
    if (existing) {
      existing.value = value;
      existing.enabled = true;
    } else {
      ctx.spec.headers.push({ ...emptyKeyValue(), key, value });
    }
  };

  const pm = {
    environment: {
      get: (key: string) => ctx.envUpdates[key] ?? envVars[key],
      set: (key: string, value: unknown) => {
        ctx.envUpdates[key] = stringify(value);
      },
      unset: (key: string) => {
        ctx.envUpdates[key] = '';
      },
      has: (key: string) => (ctx.envUpdates[key] ?? envVars[key]) !== undefined,
      name: ctx.env?.name ?? '',
    },
    variables: {
      get: (key: string) =>
        ctx.spec.variables[key] ?? ctx.envUpdates[key] ?? envVars[key],
      set: (key: string, value: unknown) => {
        ctx.spec.variables = { ...ctx.spec.variables, [key]: stringify(value) };
      },
    },
    request: {
      get method() {
        return ctx.spec.method;
      },
      set method(m: string) {
        ctx.spec.method = String(m).toUpperCase();
      },
      get url() {
        return ctx.spec.url;
      },
      set url(u: string) {
        ctx.spec.url = String(u);
      },
      headers: {
        add: (h: { key: string; value: string }) => upsertHeader(h.key, h.value),
        upsert: (h: { key: string; value: string }) => upsertHeader(h.key, h.value),
        get: (key: string) =>
          ctx.spec.headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value,
        remove: (key: string) => {
          ctx.spec.headers = ctx.spec.headers.filter(
            (h) => h.key.toLowerCase() !== key.toLowerCase()
          );
        },
      },
    },
    test: (name: string, fn: () => void) => {
      try {
        fn();
        ctx.results.push({ name, passed: true, error: null });
      } catch (err: any) {
        ctx.results.push({ name, passed: false, error: String(err?.message ?? err) });
      }
    },
    expect: (actual: unknown) => new Expectation(actual),
    ...(ctx.response
      ? {
          response: {
            code: ctx.response.status,
            status: ctx.response.status_text,
            responseTime: ctx.response.time_ms,
            responseSize: ctx.response.size_bytes,
            headers: {
              get: (key: string) =>
                ctx.response!.headers.find(
                  (h) => h.key.toLowerCase() === key.toLowerCase()
                )?.value,
            },
            text: () => ctx.response!.body,
            json: () => JSON.parse(ctx.response!.body),
            to: {
              have: {
                status: (code: number) => {
                  if (ctx.response!.status !== code) {
                    throw new Error(
                      `expected response to have status ${code} but got ${ctx.response!.status}`
                    );
                  }
                },
              },
            },
          },
        }
      : {}),
  };

  return pm;
}

function runInSandbox(code: string, ctx: PmContext): string | null {
  const pm = makePm(ctx);
  const consoleShim = {
    log: (...args: unknown[]) => ctx.logs.push(args.map(stringify).join(' ')),
    warn: (...args: unknown[]) => ctx.logs.push('⚠ ' + args.map(stringify).join(' ')),
    error: (...args: unknown[]) => ctx.logs.push('✖ ' + args.map(stringify).join(' ')),
  };
  try {
    // Postman scripts are plain synchronous JS against the pm API; run them the
    // same way. Window globals stay reachable — this is a convenience sandbox
    // for the user's own scripts, not a security boundary.
    const fn = new Function('pm', 'console', `"use strict";\n${code}`);
    fn(pm, consoleShim);
    return null;
  } catch (err: any) {
    return String(err?.message ?? err);
  }
}

/** Run the pre-request script against a deep copy of the request. */
export function runPreRequestScript(
  spec: RequestSpec,
  env: EnvironmentEntity | null
): PreRequestOutcome {
  const copy: RequestSpec = JSON.parse(JSON.stringify(spec));
  if (!copy.pre_request_script.trim()) {
    return { spec: copy, envUpdates: {}, logs: [], error: null };
  }
  const ctx: PmContext = { spec: copy, env, envUpdates: {}, logs: [], results: [] };
  const error = runInSandbox(copy.pre_request_script, ctx);
  // Environment sets should influence this very send, before the round-trip.
  copy.variables = { ...ctx.envUpdates, ...copy.variables };
  return { spec: copy, envUpdates: ctx.envUpdates, logs: ctx.logs, error };
}

/** Run the test script against the received response. */
export function runTestScript(
  spec: RequestSpec,
  env: EnvironmentEntity | null,
  response: ExecutedResponse
): TestOutcome {
  if (!spec.test_script.trim()) {
    return { results: [], envUpdates: {}, logs: [], error: null };
  }
  const ctx: PmContext = {
    spec: JSON.parse(JSON.stringify(spec)),
    env,
    envUpdates: {},
    logs: [],
    results: [],
    response,
  };
  const error = runInSandbox(spec.test_script, ctx);
  return { results: ctx.results, envUpdates: ctx.envUpdates, logs: ctx.logs, error };
}

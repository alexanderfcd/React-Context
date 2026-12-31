import { CreateContext } from "../src/index";

const values: [string, unknown][] = [
  ["zero", 0],
  ["NaN", NaN],
  ["number", 42],
  ["bigint", 0n],
  ["empty string", ""],
  ["string", "text"],
  ["false", false],
  ["true", true],
  ["null", null],
  ["undefined", undefined],
  ["symbol", Symbol("s")],
  ["object", { a: 1 }],
  ["array", [1, 2]],
  ["Map", new Map([[1, 2]])],
];

test.each(values)("stores %s", (_name, value) => {
  const store = new CreateContext<unknown>("before");
  const handler = jest.fn();
  store.subscribe(handler);
  store.commit(value);
  expect(store.getState()).toBe(value);
  expect(handler.mock.calls).toEqual([[value]]);
});

test("is null and uninitialized until something is written", () => {
  const store = new CreateContext<number | null>();
  expect(store.getState()).toBeNull();
  expect(store.isInitialized()).toBe(false);
  store.commit(null);
  expect(store.isInitialized()).toBe(true);
});

test("a function given as the initial state is stored, not called", () => {
  const fn = jest.fn();
  expect(new CreateContext(fn).getState()).toBe(fn);
  expect(fn).not.toHaveBeenCalled();
});

describe("functional updates", () => {
  test("receive the latest state, in sequence", () => {
    const store = new CreateContext(0);
    for (let i = 0; i < 3; i++) store.commit((n) => n + 1);
    store.setState((n) => n * 10);
    expect(store.getState()).toBe(30);
  });

  test("receive undefined and null as they are", () => {
    const store = new CreateContext<unknown>();
    const seen: unknown[] = [];
    store.commit((previous: unknown) => void seen.push(previous));
    store.commit((previous: unknown) => void seen.push(previous));
    expect(seen).toEqual([null, undefined]);
  });

  test("can store a function by returning it", () => {
    const fn = () => 1;
    const store = new CreateContext<(() => number) | null>(null);
    store.commit(() => fn);
    expect(store.getState()).toBe(fn);
  });

  test("leave everything untouched when they throw", () => {
    const store = new CreateContext(1);
    const handler = jest.fn();
    store.commit(2);
    store.commit(3);
    store.undo();
    store.subscribe(handler);
    expect(() =>
      store.commit(() => {
        throw new Error("updater");
      })
    ).toThrow("updater");
    expect(store.getState()).toBe(2);
    expect(store.hasRedo()).toBe(true);
    expect(handler).not.toHaveBeenCalled();
    store.redo();
    expect(store.getState()).toBe(3);
  });
});

describe("no-op updates", () => {
  test.each(values)("committing %s twice notifies once", (_name, value) => {
    const store = new CreateContext<unknown>("before");
    const handler = jest.fn();
    store.subscribe(handler);
    store.commit(value);
    store.commit(value);
    store.commit((previous: unknown) => previous);
    expect(handler).toHaveBeenCalledTimes(1);
    store.undo();
    expect(store.getState()).toBe("before");
  });

  test("an equal but new object is a change", () => {
    const store = new CreateContext({ a: 1 });
    const handler = jest.fn();
    store.subscribe(handler);
    store.commit({ a: 1 });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("0 and -0 are different states", () => {
    const store = new CreateContext(0);
    store.commit(-0);
    expect(store.getState()).toBe(-0);
  });

  test("mutating in place and committing the same object is a no-op", () => {
    const state = { n: 1 };
    const store = new CreateContext(state);
    const handler = jest.fn();
    store.subscribe(handler);
    state.n = 2;
    store.commit(state);
    expect(handler).not.toHaveBeenCalled();
    expect(store.hasUndo()).toBe(false);
  });
});

describe("silent setState", () => {
  test("does not notify, but is announced by the next commit", () => {
    const store = new CreateContext(1);
    const handler = jest.fn();
    store.subscribe(handler);
    store.setState(2);
    expect(store.getState()).toBe(2);
    expect(handler).not.toHaveBeenCalled();
    store.commit(2);
    expect(handler.mock.calls).toEqual([[2]]);
    store.commit(2);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("creates one history entry, also when announced", () => {
    const store = new CreateContext(1);
    store.setState(2);
    store.commit(2);
    store.undo();
    expect(store.getState()).toBe(1);
  });
});

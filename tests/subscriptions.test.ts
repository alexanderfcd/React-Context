import { CreateContext } from "../src/index";

let store: CreateContext<number>;
let log: string[];
const logger = (name: string) => (state: number) =>
  void log.push(`${name}${state}`);

beforeEach(() => {
  store = new CreateContext(0);
  log = [];
});

test("notifies all subscribers in subscription order", () => {
  for (const name of ["a", "b", "c"]) store.subscribe(logger(name));
  store.commit(1);
  expect(log).toEqual(["a1", "b1", "c1"]);
});

test("subscribe returns an idempotent unsubscribe", () => {
  const handler = logger("a");
  const unsubscribe = store.subscribe(handler);
  store.subscribe(handler);
  unsubscribe();
  unsubscribe();
  store.commit(1);
  expect(log).toEqual(["a1"]);
});

test("a handler subscribed twice runs twice and is removed one at a time", () => {
  const handler = logger("a");
  store.subscribe(handler);
  store.subscribe(handler);
  store.commit(1);
  store.unsubscribe(handler);
  store.commit(2);
  store.unsubscribe(handler);
  store.commit(3);
  expect(log).toEqual(["a1", "a1", "a2"]);
});

test("a handler removing itself does not skip the next one", () => {
  const a = () => {
    log.push("a");
    store.unsubscribe(a);
  };
  store.subscribe(a);
  store.subscribe(logger("b"));
  store.subscribe(logger("c"));
  store.commit(1);
  store.commit(2);
  expect(log).toEqual(["a", "b1", "c1", "b2", "c2"]);
});

test("a handler removed before its turn is not called", () => {
  const b = logger("b");
  store.subscribe(() => store.unsubscribe(b));
  store.subscribe(b);
  store.subscribe(logger("c"));
  store.commit(1);
  expect(log).toEqual(["c1"]);
});

test("a handler added during a notification waits for the next one", () => {
  let added = false;
  store.subscribe(() => {
    if (!added) store.subscribe(logger("late"));
    added = true;
  });
  store.commit(1);
  expect(log).toEqual([]);
  store.commit(2);
  expect(log).toEqual(["late2"]);
});

test("a nested commit delivers the final state once to later handlers", () => {
  store.subscribe((state) => {
    log.push(`a${state}`);
    if (state === 1) store.commit(2);
  });
  store.subscribe(logger("b"));
  store.commit(1);
  expect(log).toEqual(["a1", "a2", "b2"]);
  expect(store.getState()).toBe(2);
});

describe("throwing handlers", () => {
  const boom = (message: string) => () => {
    throw new Error(message);
  };

  test("do not stop the others, and the error reaches the caller", () => {
    store.subscribe(logger("a"));
    store.subscribe(boom("first"));
    store.subscribe(logger("b"));
    expect(() => store.commit(1)).toThrow("first");
    expect(log).toEqual(["a1", "b1"]);
    expect(store.getState()).toBe(1);
    expect(() => store.undo()).toThrow("first");
    expect(store.getState()).toBe(0);
    expect(() => store.redo()).toThrow("first");
    expect(store.getState()).toBe(1);
  });

  test("are reported together when there are several", () => {
    store.subscribe(boom("first"));
    store.subscribe(boom("second"));
    let error: unknown;
    try {
      store.commit(1);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(AggregateError);
    expect((error as AggregateError).errors.map((e) => e.message)).toEqual([
      "first",
      "second",
    ]);
  });

  test("inside a nested commit still reach the outer caller", () => {
    store.subscribe((state) => {
      if (state === 1) store.commit(2);
    });
    store.subscribe((state) => {
      if (state === 2) throw new Error("nested");
    });
    store.subscribe(logger("c"));
    expect(() => store.commit(1)).toThrow("nested");
    expect(log).toEqual(["c2"]);
  });
});

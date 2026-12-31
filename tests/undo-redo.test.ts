import { CreateContext } from "../src/index";

const a = { id: "a" };
const b = { id: "b" };
const c = { id: "c" };

/** Commits the states after the first, then walks back and forth over them. */
function expectWalkable(states: unknown[]) {
  const store = new CreateContext<unknown>("start");
  const handler = jest.fn();
  states.forEach((state) => store.commit(state));
  store.subscribe(handler);

  const back = ["start", ...states.slice(0, -1)].reverse();
  for (const expected of back) {
    expect(store.hasUndo()).toBe(true);
    store.undo();
    expect(store.getState()).toBe(expected);
    expect(handler).toHaveBeenLastCalledWith(expected);
  }
  expect(store.hasUndo()).toBe(false);
  for (const expected of states) {
    expect(store.hasRedo()).toBe(true);
    store.redo();
    expect(store.getState()).toBe(expected);
    expect(handler).toHaveBeenLastCalledWith(expected);
  }
  expect(store.hasRedo()).toBe(false);
  expect(handler).toHaveBeenCalledTimes(states.length * 2);
}

test.each<[string, unknown[]]>([
  ["falsy values", [0, false, "", null, undefined, NaN, 0n]],
  ["only undefined", [undefined]],
  ["only null", [null]],
  ["objects", [a, b, c]],
  ["arrays", [[], [1], [1, 2]]],
  ["repeated references", [a, b, a, c, a, b]],
  ["repeated primitives", [1, 2, 1, 2, 1]],
  ["alternating falsy values", [0, null, 0, undefined, 0]],
])("undoes and redoes %s", (_name, states) => expectWalkable(states));

test("the initial state may be falsy", () => {
  const store = new CreateContext(0);
  store.commit(1);
  store.undo();
  expect(store.getState()).toBe(0);
});

test("undo and redo at the boundaries do nothing", () => {
  const store = new CreateContext(1);
  const handler = jest.fn();
  store.subscribe(handler);
  store.undo();
  store.redo();
  expect(store.getState()).toBe(1);
  expect(handler).not.toHaveBeenCalled();
});

test("without an initial state the first write is the baseline", () => {
  const store = new CreateContext<number>();
  store.undo();
  store.redo();
  expect(store.getState()).toBeNull();
  store.commit(1);
  expect(store.hasUndo()).toBe(false);
  store.undo();
  expect(store.getState()).toBe(1);
});

test("a commit after undo discards the redo history", () => {
  const store = new CreateContext(1);
  [2, 3, 4].forEach((n) => store.commit(n));
  store.undo();
  store.undo();
  store.commit(5);
  expect(store.hasRedo()).toBe(false);
  store.redo();
  expect(store.getState()).toBe(5);
  store.undo();
  expect(store.getState()).toBe(2);
  store.undo();
  expect(store.getState()).toBe(1);
});

test("a commit after a partial redo discards what was left", () => {
  const store = new CreateContext(1);
  [2, 3, 4].forEach((n) => store.commit(n));
  store.undo();
  store.undo();
  store.redo();
  store.commit(9);
  store.undo();
  expect(store.getState()).toBe(3);
  store.redo();
  expect(store.getState()).toBe(9);
  expect(store.hasRedo()).toBe(false);
});

test("a silent write after undo also discards the redo history", () => {
  const store = new CreateContext(1);
  store.commit(2);
  store.undo();
  store.setState(3);
  expect(store.hasRedo()).toBe(false);
});

test("a no-op commit after undo keeps the redo history", () => {
  const store = new CreateContext(1);
  store.commit(2);
  store.undo();
  store.commit(1);
  store.redo();
  expect(store.getState()).toBe(2);
});

test("undo can be triggered from a subscriber", () => {
  const store = new CreateContext(1);
  store.subscribe((state) => {
    if (state < 0) store.undo();
  });
  store.commit(-1);
  expect(store.getState()).toBe(1);
  expect(store.hasRedo()).toBe(true);
});

import { CreateContext, type CreateContextOptions } from "../src/index";

function undoAll(store: CreateContext<number>): number[] {
  const seen: number[] = [];
  while (store.hasUndo()) {
    store.undo();
    seen.push(store.getState());
  }
  return seen;
}

function filled(count: number, options?: CreateContextOptions) {
  const store = new CreateContext(1, options);
  for (let n = 2; n <= count; n++) store.commit(n);
  return store;
}

test("keeps historySize entries including the current one", () => {
  expect(undoAll(filled(10, { historySize: 3 }))).toEqual([9, 8]);
});

test.each([
  ["exactly at", 3, [2, 1]],
  ["one below", 2, [1]],
  ["one above", 4, [3, 2]],
])("%s the limit", (_name, count, expected) => {
  expect(undoAll(filled(count, { historySize: 3 }))).toEqual(expected);
});

test("undo and redo work repeatedly at the limit", () => {
  const store = filled(10, { historySize: 3 });
  for (let i = 0; i < 3; i++) {
    expect(undoAll(store)).toEqual([9, 8]);
    store.redo();
    store.redo();
    store.redo();
    expect(store.getState()).toBe(10);
  }
  store.undo();
  store.commit(20);
  store.commit(21);
  expect(undoAll(store)).toEqual([20, 9]);
});

test.each([1, 0, -5])("historySize %d keeps only the current state", (size) => {
  const store = filled(5, { historySize: size });
  expect(store.hasUndo()).toBe(false);
  expect(store.hasRedo()).toBe(false);
  expect(store.getState()).toBe(5);
});

test.each([undefined, NaN])("historySize %s means the default", (size) => {
  expect(undoAll(filled(1200, { historySize: size }))).toHaveLength(998);
});

test("defaults to 999 entries", () => {
  expect(undoAll(filled(1200))).toHaveLength(998);
});

test("may be unlimited", () => {
  expect(undoAll(filled(1200, { historySize: Infinity }))).toHaveLength(1199);
});

test("lowering settings.historySize trims on the next write", () => {
  const store = filled(20);
  store.settings.historySize = 3;
  store.commit(21);
  expect(undoAll(store)).toEqual([20, 19]);
});

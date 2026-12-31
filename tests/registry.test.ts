import {
  CreateContext,
  createScope,
  globalScope,
  stateApi,
  updateGlobalState,
} from "../src/index";

afterEach(() => globalScope.clear());

const specialNames = [
  "toString",
  "constructor",
  "__proto__",
  "proto",
  "prototype",
  "hasOwnProperty",
  "valueOf",
  "",
  " ",
  "a.b[0]",
  "名前",
];

test.each(specialNames)("supports the context name %j", (name) => {
  expect(globalScope.has(name)).toBe(false);
  const api = stateApi<string>(name);
  expect(api).toBeInstanceOf(CreateContext);
  api.commit(`value of ${name}`);
  expect(stateApi(name)).toBe(api);
  expect(stateApi(name).getState()).toBe(`value of ${name}`);
});

test("special names do not collide with each other", () => {
  for (const name of specialNames) stateApi<string>(name).commit(name);
  for (const name of specialNames) expect(stateApi(name).getState()).toBe(name);
});

test("contexts are independent", () => {
  updateGlobalState<number>("a")(1);
  updateGlobalState<number>("b")(2);
  stateApi("a").undo();
  expect(stateApi("a").getState()).toBe(1);
  expect(stateApi("b").getState()).toBe(2);
});

test("a context is initialized once, by its first access", () => {
  updateGlobalState("once", "first");
  updateGlobalState("once", "second");
  expect(stateApi("once").getState()).toBe("first");
  expect(stateApi("once").hasUndo()).toBe(false);
});

test("non-string names from JavaScript behave like object keys", () => {
  const symbol = Symbol("s");
  expect(stateApi(1 as unknown as string)).toBe(stateApi("1"));
  expect(stateApi(undefined as unknown as string)).toBe(stateApi("undefined"));
  expect(stateApi(symbol as unknown as string)).not.toBe(
    stateApi(Symbol("s") as unknown as string)
  );
});

test("the setter is stable and works detached", () => {
  expect(updateGlobalState("n")).toBe(updateGlobalState("n"));
  const set = updateGlobalState<number>("n");
  set(3);
  expect(stateApi("n").getState()).toBe(3);
});

describe("scopes", () => {
  test("do not share state with each other or the global scope", () => {
    const a = createScope();
    const b = createScope();
    a.stateApi<string>("user").commit("alice");
    b.stateApi<string>("user").commit("bob");
    expect(a.stateApi("user").getState()).toBe("alice");
    expect(b.stateApi("user").getState()).toBe("bob");
    expect(globalScope.has("user")).toBe(false);
  });

  test("declared initial states win over the ones given on access", () => {
    const scope = createScope({ initialState: { n: 0, u: undefined } });
    expect(scope.stateApi("n", 5).getState()).toBe(0);
    expect(scope.stateApi<unknown>("u", 5).getState()).toBeUndefined();
    expect(scope.stateApi("other", 5).getState()).toBe(5);
    // Only own properties count as declared.
    expect(scope.stateApi("toString").getState()).toBeNull();
  });

  test("apply their history size to every state", () => {
    const api = createScope({ historySize: 2 }).stateApi("n", 1);
    api.commit(2);
    api.commit(3);
    api.undo();
    api.undo();
    expect(api.getState()).toBe(2);
  });

  test("delete and clear forget states", () => {
    const scope = createScope({ initialState: { a: 1 } });
    scope.stateApi<number>("a").commit(2);
    scope.stateApi("b", 1);
    expect(scope.delete("a")).toBe(true);
    expect(scope.delete("a")).toBe(false);
    expect(scope.stateApi("a").getState()).toBe(1);
    scope.clear();
    expect(scope.has("a")).toBe(false);
    expect(scope.has("b")).toBe(false);
  });

  test("dehydrate returns current, unread initial and special names", () => {
    const scope = createScope({ initialState: { unread: 1, changed: 1 } });
    scope.stateApi<number>("changed").commit(2);
    scope.stateApi<number>("__proto__").commit(3);
    scope.stateApi<null>("null").commit(null);
    scope.stateApi("never written");
    expect(JSON.parse(JSON.stringify(scope.dehydrate()))).toEqual(
      JSON.parse('{"unread":1,"changed":2,"__proto__":3,"null":null}')
    );
    expect(Object.keys(scope.dehydrate())).not.toContain("never written");
  });
});

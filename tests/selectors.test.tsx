/** @jest-environment jsdom */
import { act, render } from "@testing-library/react";
import { useEffect, useState } from "react";
import {
  globalScope,
  stateApi,
  useGlobalReducer,
  useGlobalState,
} from "../src/index";

afterEach(() => globalScope.clear());

test.each([false, true])(
  "an inline selector returning new objects does not loop (useCache=%s)",
  (cache) => {
    stateApi("s").setState({ n: 1 });
    let renders = 0;
    const View = () => {
      renders++;
      return useGlobalReducer("s", (s) => ({ n: s.n as number }), cache).n;
    };
    const { container } = render(<View />);
    expect(renders).toBe(1);
    act(() => stateApi("s").commit({ n: 2 }));
    expect(container.textContent).toBe("2");
    expect(renders).toBe(2);
  }
);

test("a stable selector keeps its result across unrelated renders", () => {
  stateApi("s").setState({ n: 1 });
  const select = jest.fn((s: { n: number }) => [s.n]);
  const effect = jest.fn();
  let rerender!: (n: number) => void;
  const View = () => {
    rerender = useState(0)[1];
    const selected = useGlobalReducer("s", select);
    useEffect(() => effect(selected), [selected]);
    return null;
  };
  render(<View />);
  act(() => rerender(1));
  act(() => rerender(2));
  expect(select).toHaveBeenCalledTimes(1);
  expect(effect).toHaveBeenCalledTimes(1);
});

test("a selector returning a part of the state keeps its reference", () => {
  const part = { deep: true };
  stateApi("s").setState({ part, n: 1 });
  const seen = new Set<unknown>();
  const View = () => {
    seen.add(useGlobalReducer("s", (s) => s.part));
    return null;
  };
  render(<View />);
  act(() => stateApi("s").commit({ part, n: 2 }));
  expect([...seen]).toEqual([part]);
  expect(seen.has(part)).toBe(true);
});

test("the state itself, its setter, undo, redo and api are stable", () => {
  const seen: unknown[][] = [];
  let rerender!: (n: number) => void;
  const View = () => {
    rerender = useState(0)[1];
    seen.push(useGlobalState("o", { a: 1 }));
    return null;
  };
  render(<View />);
  act(() => rerender(1));
  expect(seen).toHaveLength(2);
  seen[1]!.forEach((item, i) => expect(item).toBe(seen[0]![i]));
});

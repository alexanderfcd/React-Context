/** @jest-environment jsdom */
import { act, render } from "@testing-library/react";
import { Component, memo, type ReactNode } from "react";
import {
  createScope,
  globalScope,
  stateApi,
  StateScopeProvider,
  useGlobalReducer,
} from "../src/index";

afterEach(() => globalScope.clear());

const show = (value: unknown) =>
  value === undefined ? "undefined" : JSON.stringify(value);

describe.each([false, true])("useGlobalReducer with useCache=%s", (cache) => {
  test.each<[string, unknown]>([
    ["number", 5],
    ["zero", 0],
    ["string", "abc"],
    ["empty string", ""],
    ["boolean", false],
    ["null", null],
    ["undefined", undefined],
    ["object", { a: 1 }],
    ["array", [1]],
  ])("supports %s as source state", (_name, state) => {
    stateApi("s").setState(() => state);
    const select = (value: unknown) => ({ value });
    const View = () => show(useGlobalReducer("s", select, cache).value);
    expect(render(<View />).container.textContent).toBe(show(state));
  });

  test("supports a state nothing has written yet", () => {
    const View = () => useGlobalReducer("new", (s) => String(s), cache);
    const { container } = render(<View />);
    expect(container.textContent).toBe("null");
    act(() => stateApi("new").commit(1));
    expect(container.textContent).toBe("1");
  });

  test.each<[string, (s: { n: number }) => unknown]>([
    ["number", (s) => s.n],
    ["string", (s) => `#${s.n}`],
    ["boolean", (s) => s.n > 1],
    ["array", (s) => [s.n]],
    ["object", (s) => ({ n: s.n })],
    ["null", (s) => (s.n > 1 ? null : 0)],
    ["undefined", (s) => (s.n > 1 ? undefined : 0)],
  ])("supports a selector returning %s", (_name, select) => {
    stateApi("s").setState({ n: 1 });
    const selector = jest.fn(select);
    const View = () => show(useGlobalReducer("s", selector, cache));
    const { container } = render(<View />);
    expect(container.textContent).toBe(show(select({ n: 1 })));
    act(() => stateApi("s").commit({ n: 2 }));
    expect(container.textContent).toBe(show(select({ n: 2 })));
    // Once per state, whatever it returns.
    expect(selector).toHaveBeenCalledTimes(2);
  });

  test("different inline selectors on one state do not share results", () => {
    stateApi("s").setState({ a: 1, b: 2 });
    const View = () => {
      const a = useGlobalReducer("s", (s) => s.a, cache);
      const b = useGlobalReducer("s", (s) => s.b, cache);
      return `${a},${b}`;
    };
    expect(render(<View />).container.textContent).toBe("1,2");
  });

  test("an inline selector sees the latest props", () => {
    stateApi("s").setState({ a: 1, b: 2 });
    const View = ({ k }: { k: string }) =>
      useGlobalReducer("s", (s) => s[k] as number, cache);
    const { container, rerender } = render(<View k="a" />);
    rerender(<View k="b" />);
    expect(container.textContent).toBe("2");
  });

  test("the same selector on different states does not share results", () => {
    stateApi("x").setState({ v: "x" });
    stateApi("y").setState({ v: "y" });
    const select = (s: { v: string }) => ({ v: s.v });
    const View = () =>
      useGlobalReducer("x", select, cache).v +
      useGlobalReducer("y", select, cache).v;
    expect(render(<View />).container.textContent).toBe("xy");
  });

  test("the same selector in different scopes does not share results", () => {
    const select = (s: string) => ({ s });
    const View = () => useGlobalReducer("u", select, cache).s;
    const inScope = (u: string): ReactNode => (
      <StateScopeProvider scope={createScope({ initialState: { u } })}>
        <View />
      </StateScopeProvider>
    );
    const { container } = render(
      <>
        {inScope("alice")} {inScope("bob")}
      </>
    );
    expect(container.textContent).toBe("alice bob");
  });
});

test("useCache computes once for all components sharing a selector", () => {
  stateApi("s").setState({ n: 1 });
  const select = jest.fn((s: { n: number }) => ({ n: s.n }));
  const seen = new Set<unknown>();
  const View = () => {
    seen.add(useGlobalReducer("s", select, true));
    return null;
  };
  render(
    <>
      <View />
      <View />
      <View />
    </>
  );
  expect(select).toHaveBeenCalledTimes(1);
  expect(seen.size).toBe(1);
  act(() => stateApi("s").commit({ n: 2 }));
  expect(select).toHaveBeenCalledTimes(2);
});

test("a component renders only when its selection changes", () => {
  stateApi("s").setState({ a: 1, b: { v: 1 } });
  const renders = { a: 0, b: 0 };
  const selectB = (s: { b: object }) => s.b;
  const A = memo(() => {
    renders.a++;
    return useGlobalReducer("s", (s) => s.a as number);
  });
  const B = memo(() => {
    renders.b++;
    return show(useGlobalReducer("s", selectB));
  });
  render(
    <>
      <A />
      <B />
    </>
  );
  act(() => stateApi<{ a: number }>("s").commit((s) => ({ ...s, a: 2 })));
  expect(renders).toEqual({ a: 2, b: 1 });
});

test("a selector that throws after an update reaches the error boundary", () => {
  class Boundary extends Component<{ children: ReactNode }> {
    state = { failed: false };
    static getDerivedStateFromError = () => ({ failed: true });
    render = () => (this.state.failed ? "failed" : this.props.children);
  }
  stateApi("s").setState({ list: [1] });
  const View = () => useGlobalReducer("s", (s) => s.list.length as number);
  const onCaughtError = jest.fn();
  const { container } = render(
    <Boundary>
      <View />
    </Boundary>,
    { onCaughtError }
  );
  expect(container.textContent).toBe("1");
  act(() => stateApi("s").commit({}));
  expect(container.textContent).toBe("failed");
  expect(onCaughtError).toHaveBeenCalledTimes(1);
});

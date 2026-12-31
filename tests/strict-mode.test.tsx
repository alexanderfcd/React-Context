/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  memo,
  startTransition,
  StrictMode,
  useLayoutEffect,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import useDefault, {
  CreateContext,
  createScope,
  getGlobalState,
  globalScope,
  stateApi,
  StateScopeProvider,
  updateGlobalState,
  useGlobalReducer,
  useGlobalState,
  useStateApi,
} from "../src/index";

afterEach(() => {
  jest.restoreAllMocks();
  globalScope.clear();
});

/** Counts the live subscriptions of stores created after the call. */
function trackSubscriptions() {
  let live = 0;
  const original = CreateContext.prototype.subscribe;
  jest
    .spyOn(CreateContext.prototype, "subscribe")
    .mockImplementation(function (this: CreateContext, handler) {
      const unsubscribe = original.call(this, handler);
      live++;
      return () => {
        live--;
        unsubscribe();
      };
    });
  return () => live;
}

test("the default export is useGlobalState", () => {
  expect(useDefault).toBe(useGlobalState);
});

test("edits, undoes and redoes through the hook", () => {
  const Editor = () => {
    const [text, setText, undo, redo, api] = useGlobalState("text", "");
    return (
      <>
        <input value={text} onChange={(e) => setText(e.target.value)} />
        <button onClick={undo} disabled={!api.hasUndo()}>
          undo
        </button>
        <button onClick={redo} disabled={!api.hasRedo()}>
          redo
        </button>
      </>
    );
  };
  const Title = () => <h1>{getGlobalState<string>("text")}</h1>;
  render(
    <StrictMode>
      <Editor />
      <Title />
    </StrictMode>
  );
  const input = screen.getByRole("textbox") as HTMLInputElement;
  const button = (name: string) =>
    screen.getByRole("button", { name }) as HTMLButtonElement;
  const expectText = (text: string, undo: boolean, redo: boolean) => {
    expect(input.value).toBe(text);
    expect(screen.getByRole("heading").textContent).toBe(text);
    expect(button("undo").disabled).toBe(!undo);
    expect(button("redo").disabled).toBe(!redo);
  };
  expectText("", false, false);
  fireEvent.change(input, { target: { value: "a" } });
  fireEvent.change(input, { target: { value: "ab" } });
  expectText("ab", true, false);
  fireEvent.click(button("undo"));
  expectText("a", true, true);
  fireEvent.click(button("undo"));
  expectText("", false, true);
  fireEvent.click(button("redo"));
  expectText("a", true, true);
});

test("StrictMode initializes once and keeps one subscription per hook", () => {
  const live = trackSubscriptions();
  const View = () => <p>{useGlobalState("n", 1)[0]}</p>;
  const { container, unmount } = render(
    <StrictMode>
      <View />
      <View />
    </StrictMode>
  );
  expect(container.textContent).toBe("11");
  expect(live()).toBe(2);
  expect(stateApi("n").hasUndo()).toBe(false);
  act(() => updateGlobalState<number>("n")((n) => n + 1));
  expect(container.textContent).toBe("22");
  unmount();
  expect(live()).toBe(0);
});

test("repeated mounting and unmounting leaves no subscriptions", () => {
  const live = trackSubscriptions();
  const View = () => {
    useGlobalState("n", 1);
    useGlobalReducer("n", (n) => [n]);
    return null;
  };
  for (let i = 0; i < 20; i++) {
    const { rerender, unmount } = render(<View />);
    rerender(<View />);
    expect(live()).toBe(2);
    unmount();
    expect(live()).toBe(0);
  }
  updateGlobalState<number>("n")(2);
});

test("a component unmounted by the same update is not left behind", () => {
  const live = trackSubscriptions();
  const Child = () => useGlobalReducer("open", (o) => `child ${o}`);
  const Parent = () => (useGlobalState("open", true)[0] ? <Child /> : "closed");
  const { container } = render(<Parent />);
  expect(container.textContent).toBe("child true");
  act(() => updateGlobalState<boolean>("open")(false));
  expect(container.textContent).toBe("closed");
  expect(live()).toBe(1);
});

test("changing the name switches the subscription", () => {
  const live = trackSubscriptions();
  const View = ({ name }: { name: string }) => useGlobalState(name, name)[0];
  const { container, rerender } = render(<View name="a" />);
  rerender(<View name="b" />);
  expect(container.textContent).toBe("b");
  expect(live()).toBe(1);
  act(() => updateGlobalState<string>("b")("B"));
  expect(container.textContent).toBe("B");
});

test("nested components see the same state after rapid updates", () => {
  let renders = 0;
  const Leaf = memo(() => {
    renders++;
    return <i>{getGlobalState<number>("n")}</i>;
  });
  const Tree = ({ depth }: { depth: number }) => (
    <>
      <i>{getGlobalState<number>("n")}</i>
      {depth ? <Tree depth={depth - 1} /> : <Leaf />}
    </>
  );
  updateGlobalState("n", 0);
  const { container } = render(<Tree depth={3} />);
  act(() => {
    for (let i = 0; i < 100; i++) updateGlobalState<number>("n")((n) => n + 1);
  });
  const texts = [...container.querySelectorAll("i")].map((e) => e.textContent);
  expect(texts).toEqual(Array(5).fill("100"));
  // Batched: one mount and one update.
  expect(renders).toBe(2);
});

test("a commit in a layout effect is not missed", () => {
  const Child = () => {
    const [n, setN] = useGlobalState("n", 0);
    useLayoutEffect(() => setN(1), [setN]);
    return n;
  };
  const Parent = () => (
    <>
      {useGlobalState("n", 0)[0]}
      <Child />
    </>
  );
  expect(render(<Parent />).container.textContent).toBe("11");
});

test("hooks follow the provided scope, also when nested or replaced", () => {
  const outer = createScope({ initialState: { n: "outer" } });
  const inner = createScope({ initialState: { n: "inner" } });
  const other = createScope({ initialState: { n: "other" } });
  updateGlobalState("n", "global");
  const View = () => {
    const [n] = useGlobalState<string>("n");
    const reduced = useGlobalReducer("n", (s: string) => s.length);
    const api = useStateApi("n").getState();
    return `[${n} ${reduced} ${api} ${getGlobalState<string>("n")}]`;
  };
  const Page = ({ scope = outer }) => (
    <>
      <View />
      <StateScopeProvider scope={scope}>
        <View />
        <StateScopeProvider scope={inner}>
          <View />
        </StateScopeProvider>
      </StateScopeProvider>
    </>
  );
  const { container, rerender } = render(<Page />);
  const text = (name: string) => `[${name} ${name.length} ${name} ${name}]`;
  expect(container.textContent).toBe(
    text("global") + text("outer") + text("inner")
  );
  rerender(<Page scope={other} />);
  act(() => other.stateApi<string>("n").commit("changed"));
  expect(container.textContent).toBe(
    text("global") + text("changed") + text("inner")
  );
});

test("a concurrent render interrupted by an update does not tear", async () => {
  // Run on React's real scheduler, so that rendering is actually sliced.
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  env.IS_REACT_ACT_ENVIRONMENT = false;
  const container = document.createElement("div");
  const root = createRoot(container);
  const committed: string[][] = [];
  let slowRenders = 0;
  let duringRender = 0;
  let show!: (visible: boolean) => void;

  const Slow = () => {
    const end = performance.now() + 4;
    while (performance.now() < end);
    slowRenders++;
    return <i>{useGlobalReducer("n", (n) => ({ n })).n}</i>;
  };
  const App = () => {
    const [visible, setVisible] = useState(false);
    show = setVisible;
    useLayoutEffect(() => {
      const items = [...container.querySelectorAll("i")];
      committed.push(items.map((item) => item.textContent ?? ""));
    });
    return visible && Array.from({ length: 20 }, (_, i) => <Slow key={i} />);
  };
  const until = async (done: () => boolean) => {
    while (!done()) await new Promise((resolve) => setTimeout(resolve, 1));
  };

  try {
    updateGlobalState("n", 1);
    root.render(<App />);
    await until(() => committed.length > 0);
    startTransition(() => show(true));
    await until(() => slowRenders > 0);
    duringRender = slowRenders;
    updateGlobalState<number>("n")(2);
    await until(() => container.querySelectorAll("i").length === 20);
    expect(duringRender).toBeLessThan(20);
    for (const texts of committed) {
      expect(new Set(texts).size).toBeLessThanOrEqual(1);
    }
    expect(container.textContent).toBe("2".repeat(20));
  } finally {
    root.unmount();
    env.IS_REACT_ACT_ENVIRONMENT = true;
  }
});

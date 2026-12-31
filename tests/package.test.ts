import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Checks the built files as Node loads them, without Babel or a bundler.
const root = path.join(__dirname, "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));

const run = (script: string) =>
  execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: root,
    encoding: "utf8",
  }).trim();

test("keeps every public export and import path", () => {
  const output = run(`
    const main = await import("./index.js");
    const context = await import("./context.js");
    const store = await import("./create-context.js");
    console.log(JSON.stringify([main, context, store].map(Object.keys)));
  `);
  const [main, context, store] = JSON.parse(output);
  expect(main).toEqual([
    "CreateContext",
    "StateScopeProvider",
    "createScope",
    "default",
    "getCtx",
    "getGlobalState",
    "globalScope",
    "hydrateScope",
    "stateApi",
    "updateCtx",
    "updateGlobalState",
    "useCtx",
    "useGlobalReducer",
    "useGlobalState",
    "useReducer",
    "useScope",
    "useStateApi",
  ]);
  expect(context).toEqual(
    expect.arrayContaining([
      "getCtx",
      "stateApi",
      "updateCtx",
      "useCtx",
      "useReducer",
    ])
  );
  expect(store).toEqual(["CreateContext"]);
});

test("server renders from a native ES module", () => {
  const output = run(`
    import { createElement } from "react";
    import { renderToString } from "react-dom/server";
    import { createScope, StateScopeProvider, useGlobalState } from "./index.js";
    const scope = createScope({ initialState: { n: 5 } });
    const View = () => createElement("p", null, useGlobalState("n")[0]);
    console.log(renderToString(
      createElement(StateScopeProvider, { scope }, createElement(View))
    ));
  `);
  expect(output).toBe("<p>5</p>");
});

test("marks the hooks as client code", () => {
  const source = readFileSync(path.join(root, "context.js"), "utf8");
  expect(source.startsWith('"use client";')).toBe(true);
});

test("publishes every file it points to", () => {
  expect(existsSync(path.join(root, pkg.types))).toBe(true);
  expect(existsSync(path.join(root, pkg.main))).toBe(true);
  for (const file of pkg.files) {
    expect([file, existsSync(path.join(root, file))]).toEqual([file, true]);
  }
});

import { TextDecoder, TextEncoder } from "node:util";

// jsdom lacks these; react-dom/server needs them.
Object.assign(globalThis, {
  TextEncoder: globalThis.TextEncoder ?? TextEncoder,
  TextDecoder: globalThis.TextDecoder ?? TextDecoder,
});

// React reports unstable snapshots, hydration mismatches and missing act()
// through console.error, so any unexpected call fails the test.
let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  const calls = consoleError.mock.calls.slice();
  consoleError.mockRestore();
  expect(calls).toEqual([]);
});

// Run with `npm run bench`. Pass a path to benchmark another build's
// create-context.js, for example one checked out from an older version.
import { pathToFileURL } from "node:url";

const file = process.argv[2] ?? "create-context.js";
const { CreateContext } = await import(pathToFileURL(file).href);

function measure(name, iterations, setup) {
  const samples = [];
  for (let i = 0; i < 7; i++) {
    const run = setup();
    const start = performance.now();
    for (let n = 1; n <= iterations; n++) run(n);
    samples.push(((performance.now() - start) / iterations) * 1e6);
  }
  const median = samples.sort((a, b) => a - b)[3];
  console.log(`${name.padEnd(44)}${median.toFixed(0).padStart(10)} ns/op`);
}

measure("commit, no subscribers", 20000, () => {
  const store = new CreateContext(0);
  return (n) => store.commit(n);
});

measure("commit, 1000 subscribers", 2000, () => {
  const store = new CreateContext(0);
  for (let i = 0; i < 1000; i++) store.subscribe(() => {});
  return (n) => store.commit(n);
});

measure("commit of the same state, 1000 subscribers", 2000, () => {
  const store = new CreateContext(0);
  for (let i = 0; i < 1000; i++) store.subscribe(() => {});
  return () => store.commit(0);
});

measure("undo and redo over 999 distinct objects", 2000, () => {
  const store = new CreateContext({});
  for (let i = 0; i < 998; i++) store.commit({ i });
  return () => {
    store.undo();
    store.redo();
  };
});

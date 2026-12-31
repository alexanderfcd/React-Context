// Compile-time tests: run by `npm run test:types`, never executed.
import {
  createScope,
  getGlobalState,
  stateApi,
  updateGlobalState,
  useGlobalReducer,
  useGlobalState,
  useStateApi,
} from "react-usectx";
import { expectType } from "../assert.js";

type User = { name: string } | null;

declare module "react-usectx" {
  interface GlobalStateMap {
    user: { name: string } | null;
    count: number;
  }
}

// Declared names know their types everywhere.
const [user, setUser] = useGlobalState("user");
expectType<User>()(user);
setUser({ name: "Ann" });
setUser((previous) => {
  expectType<User>()(previous);
  return null;
});
expectType<User>()(getGlobalState("user"));
expectType<User>()(stateApi("user").getState());
expectType<User>()(useStateApi("user").getState());
expectType<User>()(createScope().stateApi("user").getState());
expectType<string | undefined>()(useGlobalReducer("user", (u) => u?.name));
updateGlobalState("count", 0)((n) => n + 1);

// A mistake cannot fall back to the untyped signatures.
// @ts-expect-error -- wrong initial state
useGlobalState("count", "zero");
// @ts-expect-error -- wrong initial state
updateGlobalState("count", "zero");
// @ts-expect-error -- wrong value
updateGlobalState("user")(5);
// @ts-expect-error -- wrong selector parameter
useGlobalReducer("user", (n: number) => n);

// Other names keep working.
expectType<string>()(useGlobalState("other", "")[0]);
expectType<number>()(getGlobalState<number>("other"));

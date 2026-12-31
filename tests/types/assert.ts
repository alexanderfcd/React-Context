type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

/** Compiles only if `actual` has exactly the type `Expected`. */
export declare function expectType<Expected>(): <Actual>(
  actual: Actual,
  ...mismatch: Equal<Actual, Expected> extends true ? [] : [never]
) => void;

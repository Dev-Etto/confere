import { confereMatchers } from "confere/testing";
import type { ConfereMatchers } from "confere/testing";

declare global {
  namespace jest {
    interface Matchers<R, T = {}> extends ConfereMatchers<R> {}
  }
}

expect.extend(confereMatchers);

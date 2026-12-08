import { expect, test } from "bun:test";
import { reportLovableError } from "../src/lib/lovable-error-reporting.ts";

test("error reporting cannot throw through the recovery screen", () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let called = false;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: { pathname: "/test" },
      __lovableEvents: {
        captureException() {
          called = true;
          throw undefined;
        },
      },
    },
  });

  try {
    expect(() => reportLovableError(undefined)).not.toThrow();
    expect(called).toBe(true);
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      delete globalThis.window;
    }
  }
});
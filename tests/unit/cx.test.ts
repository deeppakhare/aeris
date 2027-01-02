import { describe, expect, it } from "vitest";
import { cx } from "@/lib/cx";

describe("cx", () => {
  it("joins truthy class names", () => {
    expect(cx("grid", "gap-4")).toBe("grid gap-4");
  });

  it("drops falsy values", () => {
    expect(cx("grid", false, null, undefined, "gap-4")).toBe("grid gap-4");
  });
});

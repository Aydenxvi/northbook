import { describe, expect, it } from "vitest";
import { isMotionMode, readMotionMode, MOTION_MODES } from "@/lib/motion-preferences";

describe("visual preference validation", () => {
  it("accepts only supported values", () => {
    expect(MOTION_MODES).toEqual(["expressive", "calm", "off"]);
    expect(isMotionMode("expressive")).toBe(true);
    expect(isMotionMode("calm")).toBe(true);
    expect(isMotionMode("off")).toBe(true);
    expect(isMotionMode("unknown")).toBe(false);
    expect(isMotionMode(null)).toBe(false);
  });
  it("has a predictable SSR default", () => {
    // Vitest defaults to Node. In a browser this reads localStorage.
    expect(typeof readMotionMode()).toBe("string");
  });
});

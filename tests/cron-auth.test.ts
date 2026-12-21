import { describe, expect, it } from "vitest";
import { validCronAuthorization } from "@/lib/cron-auth";

const secret = "a-really-long-cron-token-that-is-not-for-production";

describe("optional scheduled job access", () => {
  it("accepts only the exact configured bearer token", () => {
    expect(validCronAuthorization(`Bearer ${secret}`, secret)).toBe(true);
    expect(validCronAuthorization(`Bearer ${secret.slice(0, -1)}X`, secret)).toBe(false);
    expect(validCronAuthorization(secret, secret)).toBe(false);
    expect(validCronAuthorization(null, secret)).toBe(false);
  });
  it("disables the endpoint without a long configured secret", () => {
    expect(validCronAuthorization("Bearer anything", undefined)).toBe(false);
    expect(validCronAuthorization("Bearer weak", "weak")).toBe(false);
  });
});

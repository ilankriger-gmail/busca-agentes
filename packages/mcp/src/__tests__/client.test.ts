import { describe, expect, it } from "vitest";
import { formatApiError } from "../client.js";

describe("formatApiError", () => {
  it("passes through code and how_to_fix from a structured API error", () => {
    const text = formatApiError(
      401,
      {
        error: {
          code: "unauthorized",
          message: "unauthorized",
          how_to_fix:
            'Create an account with POST /v1/accounts {"email":"you@example.com"}',
        },
      },
      "",
    );
    expect(text).toContain("unauthorized");
    expect(text).toContain("code: unauthorized");
    expect(text).toContain("how_to_fix:");
    expect(text).toContain("POST /v1/accounts");
  });

  it("passes through 402 insufficient_credit", () => {
    const text = formatApiError(
      402,
      {
        error: {
          code: "insufficient_credit",
          message: "insufficient credit",
          how_to_fix: "Call POST /v1/billing/checkout",
        },
      },
      "",
    );
    expect(text).toContain("code: insufficient_credit");
    expect(text).toContain("how_to_fix: Call POST /v1/billing/checkout");
  });

  it("still accepts a legacy string error field", () => {
    expect(formatApiError(400, { error: "email is required" }, "")).toBe(
      "email is required",
    );
  });
});

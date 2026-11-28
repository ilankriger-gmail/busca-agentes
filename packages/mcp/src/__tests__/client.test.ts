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

  it("passes through 410 billing_removed", () => {
    const text = formatApiError(
      410,
      {
        error: {
          code: "billing_removed",
          message: "Busca para Agentes is now free; billing was removed.",
          how_to_fix: "No payment is required. Search is free.",
        },
      },
      "",
    );
    expect(text).toContain("code: billing_removed");
    expect(text).toContain("billing was removed");
  });

  it("still accepts a legacy string error field", () => {
    expect(formatApiError(400, { error: "email is required" }, "")).toBe(
      "email is required",
    );
  });
});

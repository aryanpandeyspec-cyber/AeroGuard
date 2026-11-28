import { describe, expect, it } from "vitest";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";
import { ForbiddenError } from "@/lib/db/repository";
import {
  consentInputSchema,
  householdActionSchema,
  userPreferencesPatchSchema,
} from "@/lib/validation/schemas";

describe("API Validation & Error Sanitization", () => {
  it("rejects malformed JSON bodies cleanly with status 400", async () => {
    const req = new Request("http://localhost/api/test", {
      method: "POST",
      body: "{bad-json",
    });
    const res = await parseJsonBody(req, consentInputSchema);
    expect(res.data).toBeUndefined();
    expect(res.response?.status).toBe(400);
    const json = await res.response?.json();
    expect(json.error).toBe("Invalid JSON request body.");
  });

  it("validates consent, preference, and household schemas strictly", () => {
    expect(
      consentInputSchema.safeParse({ consentType: "location_lookup", granted: true }).success
    ).toBe(true);
    expect(
      consentInputSchema.safeParse({ consentType: "arbitrary_type", granted: true }).success
    ).toBe(false);

    expect(
      userPreferencesPatchSchema.safeParse({ preferredExplanationStyle: "child" }).success
    ).toBe(true);
    expect(
      userPreferencesPatchSchema.safeParse({ preferredExplanationStyle: "unsafe_mode" }).success
    ).toBe(false);

    expect(
      householdActionSchema.safeParse({ action: "join", inviteCode: "AG-123456" }).success
    ).toBe(true);
    expect(householdActionSchema.safeParse({ action: "switch", householdId: "" }).success).toBe(
      false
    );
  });

  it("maps ForbiddenError to 403 and sanitizes internal database errors", async () => {
    const forbidden = handleApiError(new ForbiddenError("Household access denied."));
    expect(forbidden.status).toBe(403);

    const domain = handleApiError(new Error("Invalid invite code."));
    expect(domain.status).toBe(400);
    expect((await domain.json()).error).toBe("Invalid invite code.");

    const leaked = handleApiError(new Error("relation \"public.secret_table\" violates constraint xyz"));
    expect(leaked.status).toBe(400);
    expect((await leaked.json()).error).toBe("Request could not be completed. Please try again.");
  });
});

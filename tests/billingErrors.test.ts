import { Client, ApiError, ErrorCodes, ForbiddenError, PaymentOverdueError, PlanLimitExceededError } from "../src";

function clientWithResponse(status: number, data: unknown): Client {
  const client = new Client({ apiKey: "k", organization: "o" });
  jest.spyOn(client.http, "request").mockResolvedValue({ status, data } as never);
  return client;
}

describe("billing and permission errors", () => {
  it("raises PlanLimitExceededError with the upgrade link", async () => {
    const client = clientWithResponse(402, {
      message: "Your organization has exceeded its project limit. Please upgrade your plan to continue.",
      error: "plan_limit_exceeded",
      resource: "projects",
      usage: { used: 3, limit: 2 },
      upgrade_url: "https://dotenv.cloud/o/abc/billing",
    });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PlanLimitExceededError);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: ErrorCodes.PLAN_LIMIT_EXCEEDED,
      status: 402,
      message: "Your organization has exceeded its project limit. Please upgrade your plan to continue.",
      resource: "projects",
      upgradeUrl: "https://dotenv.cloud/o/abc/billing",
      details: { usage: { used: 3, limit: 2 } },
    });
  });

  it("leaves the upgrade link undefined when the server sends none", async () => {
    const client = clientWithResponse(402, { error: "plan_limit_exceeded", message: "Project limit reached", resource: "projects", limit: 2 });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PlanLimitExceededError);
    expect((error as PlanLimitExceededError).upgradeUrl).toBeUndefined();
    expect((error as PlanLimitExceededError).details).toEqual({ limit: 2 });
  });

  it("raises PaymentOverdueError with the pay link", async () => {
    const client = clientWithResponse(402, {
      error: "payment_overdue",
      message: "This organization is suspended until its overdue invoices are paid.",
      pay_url: "https://dotenv.cloud/pay/inv_1",
    });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PaymentOverdueError);
    expect(error).toMatchObject({ code: ErrorCodes.PAYMENT_OVERDUE, status: 402, payUrl: "https://dotenv.cloud/pay/inv_1" });
  });

  it("raises ForbiddenError naming the required permission", async () => {
    const client = clientWithResponse(403, {
      error: "insufficient_permissions",
      message: "Insufficient permissions",
      required_permission: "secret:decrypt",
    });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toMatchObject({ code: ErrorCodes.INSUFFICIENT_PERMISSIONS, status: 403, requiredPermission: "secret:decrypt" });
  });

  it("raises ForbiddenError for any 403, keeping its code and details", async () => {
    const client = clientWithResponse(403, { error: "version_locked", message: "Locked", details: { plan: "free" } });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toMatchObject({ code: ErrorCodes.VERSION_LOCKED, status: 403, details: { plan: "free" } });
    expect((error as ForbiddenError).requiredPermission).toBeUndefined();
  });

  it("raises ForbiddenError for a 403 without an error code", async () => {
    const client = clientWithResponse(403, { message: "Your organization has been suspended.", reason: "Terms violation" });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toMatchObject({ code: "api_error", status: 403, message: "Your organization has been suspended." });
  });

  it("keeps an unknown 402 code as ApiError", async () => {
    const client = clientWithResponse(402, { error: "something_else", message: "nope" });

    const error = await client.secretVersions.get("1").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(PlanLimitExceededError);
    expect(error).not.toBeInstanceOf(PaymentOverdueError);
  });
});

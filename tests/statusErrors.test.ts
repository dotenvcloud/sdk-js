import { Client, ApiError, ConflictError, ErrorCodes, NotFoundError, RateLimitedError, UnauthorizedError, ValidationError } from "../src";

function clientWithResponse(status: number, data: unknown, headers: Record<string, string> = {}): Client {
  const client = new Client({ apiKey: "k", organization: "o", maxRetries: 0 });
  jest.spyOn(client.http, "request").mockResolvedValue({ status, data, headers } as never);
  return client;
}

const failure = (client: Client) => client.secretVersions.get("1").catch((e: unknown) => e);

describe("status errors", () => {
  it("raises UnauthorizedError on a 401", async () => {
    const error = await failure(clientWithResponse(401, { message: "Invalid or expired token." }));

    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "api_error", status: 401, message: "Invalid or expired token." });
  });

  it("raises NotFoundError on a 404, keeping the server code", async () => {
    const error = await failure(clientWithResponse(404, { error: "not_found", message: "Not found" }));

    expect(error).toBeInstanceOf(NotFoundError);
    expect(error).toMatchObject({ code: ErrorCodes.NOT_FOUND, status: 404 });
  });

  it("raises NotFoundError for the bare 404 body", async () => {
    const error = await failure(clientWithResponse(404, { message: "Not Found" }));

    expect(error).toBeInstanceOf(NotFoundError);
    expect(error).toMatchObject({ code: "api_error", status: 404, message: "Not Found" });
  });

  it("raises ConflictError on a 409, keeping the server code", async () => {
    const error = await failure(clientWithResponse(409, { error: "key_version_conflict", message: "Refetch" }));

    expect(error).toBeInstanceOf(ConflictError);
    expect(error).toMatchObject({ code: ErrorCodes.KEY_VERSION_CONFLICT, status: 409 });
  });

  it("raises ValidationError on a 422 with the field errors", async () => {
    const error = await failure(
      clientWithResponse(422, {
        message: "The name field is required. (and 1 more error)",
        errors: { name: ["The name field is required."], slug: "The slug is taken." },
      }),
    );

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({
      code: "api_error",
      status: 422,
      errors: { name: ["The name field is required."], slug: ["The slug is taken."] },
    });
  });

  it("raises ValidationError on a 422 machine code without field errors", async () => {
    const error = await failure(clientWithResponse(422, { error: "key_proof_mismatch", message: "Wrong key" }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ code: ErrorCodes.KEY_PROOF_MISMATCH, status: 422, errors: {} });
  });

  it("raises RateLimitedError on a 429 with Retry-After in seconds", async () => {
    const error = await failure(clientWithResponse(429, { message: "Too many attempts." }, { "retry-after": "17" }));

    expect(error).toBeInstanceOf(RateLimitedError);
    expect(error).toMatchObject({ status: 429, retryAfter: 17 });
  });

  it("leaves retryAfter undefined when the 429 has no Retry-After", async () => {
    const error = await failure(clientWithResponse(429, { message: "Too many attempts." }));

    expect(error).toBeInstanceOf(RateLimitedError);
    expect((error as RateLimitedError).retryAfter).toBeUndefined();
  });

  it("keeps other statuses as ApiError", async () => {
    const error = await failure(clientWithResponse(500, { message: "Server Error" }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ status: 500 });
  });
});

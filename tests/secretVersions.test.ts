import { Client, ApiError, ErrorCodes } from "../src";

function clientWithResponse(status: number, data: unknown): Client {
  const client = new Client({ apiKey: "k", organization: "o" });
  jest.spyOn(client.http, "request").mockResolvedValue({ status, data } as never);
  return client;
}

describe("secret version locking", () => {
  it("surfaces version_locked as ApiError.code on a 403", async () => {
    const client = clientWithResponse(403, {
      error: "version_locked",
      message: "outside your plan window",
      details: { retention_days: 30 },
    });

    expect.assertions(3);
    try {
      await client.secretVersions.get("1");
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).code).toBe(ErrorCodes.VERSION_LOCKED);
      expect((e as ApiError).status).toBe(403);
    }
  });

  it("exposes the locked flag on listed versions", async () => {
    const client = clientWithResponse(200, {
      data: [
        { type: "secret-versions", id: "5", attributes: { action: "update", size_bytes: 10, is_client_encrypted: false, encryption_key_version: "1", created_at: "2026-01-01T00:00:00Z", locked: true, locked_reason: "plan_retention" } },
      ],
      meta: { total: 1 },
    });

    const result = await client.secretVersions.list("proj");
    const version = result.data[0];

    expect(version?.attributes.locked).toBe(true);
    expect(version?.attributes.locked_reason).toBe("plan_retention");
  });
});

describe("secret version delete", () => {
  function recordingClient(): { client: Client; urls: string[] } {
    const client = new Client({ apiKey: "k", organization: "o" });
    const urls: string[] = [];
    jest.spyOn(client.http, "request").mockImplementation(async (config) => {
      urls.push(`${config.method} ${config.url}`);
      return { status: 204, data: "", headers: {} } as never;
    });
    return { client, urls };
  }

  it("deletes without force by default", async () => {
    const { client, urls } = recordingClient();

    await client.secretVersions.delete("7");

    expect(urls).toEqual(["DELETE /api/v1/o/secrets/versions/7"]);
  });

  it("can force-delete a protected version", async () => {
    const { client, urls } = recordingClient();

    await client.secretVersions.delete("7", { force: true });

    expect(urls).toEqual(["DELETE /api/v1/o/secrets/versions/7?force=1"]);
  });
});

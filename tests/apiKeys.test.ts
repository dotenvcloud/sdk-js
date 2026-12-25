import { ErrorCodes } from "../src";
import { recordingClient } from "./helpers";

const raw = {
  id: "01JKEY",
  name: "CI",
  abilities: ["secret:read"],
  last_used_at: null,
  expires_at: "2027-01-01T00:00:00.000000Z",
  created_at: "2026-01-01T00:00:00.000000Z",
  created_by: { id: "1", name: "Ada" },
};

const key = {
  id: "01JKEY",
  name: "CI",
  abilities: ["secret:read"],
  lastUsedAt: null,
  expiresAt: "2027-01-01T00:00:00.000000Z",
  createdAt: "2026-01-01T00:00:00.000000Z",
  createdBy: { id: "1", name: "Ada" },
};

describe("apiKeys", () => {
  it("lists a page of keys", async () => {
    const { client, sent } = recordingClient(200, {
      data: [raw],
      links: {},
      meta: { current_page: 2, last_page: 3, per_page: 1, total: 3 },
    });

    const result = await client.apiKeys.list("01JORG", { page: 2, perPage: 1 });

    expect(result.data).toEqual([key]);
    expect(result.meta).toMatchObject({ currentPage: 2, lastPage: 3, perPage: 1, total: 3 });
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/organizations/01JORG/api-keys?page=2&per_page=1" }]);
  });

  it("creates a key and returns its token", async () => {
    const { client, sent } = recordingClient(201, {
      token: { name: "CI", token: "1|secret", abilities: ["secret:read"], expires_at: null },
      message: "API key created successfully.",
    });

    await expect(client.apiKeys.create("01JORG", { name: "CI", abilities: ["secret:read"] })).resolves.toEqual({
      name: "CI",
      token: "1|secret",
      abilities: ["secret:read"],
      expiresAt: null,
    });
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/organizations/01JORG/api-keys", data: { name: "CI", abilities: ["secret:read"] } }]);
  });

  it("sends a custom expiry with expiration custom", async () => {
    const { client, sent } = recordingClient(201, { token: {} });

    await client.apiKeys.create("01JORG", { name: "CI", abilities: ["*"], expiresAt: "2027-01-01" });

    expect(sent[0]?.data).toEqual({ name: "CI", abilities: ["*"], expiration: "custom", expires_at: "2027-01-01" });
  });

  it("sends a preset expiration", async () => {
    const { client, sent } = recordingClient(201, { token: {} });

    await client.apiKeys.create("01JORG", { name: "CI", abilities: ["*"], expiration: "90days" });

    expect(sent[0]?.data).toEqual({ name: "CI", abilities: ["*"], expiration: "90days" });
  });

  it("renames a key with PUT", async () => {
    const { client, sent } = recordingClient(200, { data: raw });

    await expect(client.apiKeys.update("01JORG", "01JKEY", { name: "CI" })).resolves.toEqual(key);
    expect(sent).toEqual([{ method: "PUT", url: "/api/v1/organizations/01JORG/api-keys/01JKEY", data: { name: "CI" } }]);
  });

  it("rotates a key and returns the new token", async () => {
    const { client, sent } = recordingClient(200, { data: { success: true, message: "ok", token: "2|new", api_key: raw } });

    await expect(client.apiKeys.rotate("01JORG", "01JKEY")).resolves.toEqual({ token: "2|new", key });
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/organizations/01JORG/api-keys/01JKEY/rotate" }]);
  });

  it("deletes a key", async () => {
    const { client, sent } = recordingClient(204, "");

    await client.apiKeys.delete("01JORG", "01JKEY");

    expect(sent).toEqual([{ method: "DELETE", url: "/api/v1/organizations/01JORG/api-keys/01JKEY" }]);
  });

  it("rejects an empty organization without sending a request", async () => {
    const { client, sent } = recordingClient(200, {});

    await expect(client.apiKeys.list("")).rejects.toMatchObject({ code: ErrorCodes.ORGANIZATION_REQUIRED });
    expect(sent).toEqual([]);
  });
});

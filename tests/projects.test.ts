import { recordingClient } from "./helpers";

const attributes = {
  id: 7,
  name: "API",
  slug: "api",
  description: null,
  secret_format: "env",
  encryption_type: null,
  versioning_enabled: true,
  rotation_history_policy: "keep",
  api_access_count: 3,
  target_count: 2,
  secret_count: 5,
  environment_count: 4,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-02T00:00:00+00:00",
};

const project = {
  id: "7",
  name: "API",
  slug: "api",
  description: null,
  secretFormat: "env",
  encryptionType: null,
  versioningEnabled: true,
  rotationHistoryPolicy: "keep",
  apiAccessCount: 3,
  targetCount: 2,
  secretCount: 5,
  environmentCount: 4,
  createdAt: "2026-01-01T00:00:00+00:00",
  updatedAt: "2026-01-02T00:00:00+00:00",
};

const single = { data: { type: "projects", id: "7", attributes } };

describe("projects", () => {
  it("lists the organization's projects, taking the id from the attributes", async () => {
    const { client, sent } = recordingClient(200, { data: [{ type: "projects", attributes }], meta: { count: 1 } });

    await expect(client.projects.list()).resolves.toEqual([project]);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/projects" }]);
  });

  it("sends list options as the query string", async () => {
    const { client, sent } = recordingClient(200, { data: [] });

    await client.projects.list({ page: 2, perPage: 10, sort: "name", filter: { name: "api" } });

    expect(sent[0]?.url).toBe("/api/v1/o/projects?page=2&per_page=10&sort=name&filter%5Bname%5D=api");
  });

  it("gets a project", async () => {
    const { client, sent } = recordingClient(200, single);

    await expect(client.projects.get("api")).resolves.toEqual(project);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/api" }]);
  });

  it("creates a server-managed project with only a name", async () => {
    const { client, sent } = recordingClient(201, single);

    await expect(client.projects.create({ name: "API" })).resolves.toEqual(project);
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/o/projects", data: { name: "API" } }]);
  });

  it("creates a client-managed project with its key proof", async () => {
    const { client, sent } = recordingClient(201, single);

    await client.projects.create({
      name: "API",
      description: "d",
      secretFormat: "json",
      storageMode: "client",
      keyHint: "laptop",
      keyCheck: "v2:proof",
      keyCheckSalt: "c2FsdA==",
      keyCheckIterations: 600000,
    });

    expect(sent[0]?.data).toEqual({
      name: "API",
      description: "d",
      secret_format: "json",
      storage_mode: "client",
      key_hint: "laptop",
      key_check: "v2:proof",
      key_check_salt: "c2FsdA==",
      key_check_iterations: 600000,
    });
  });

  it("sends a server-managed key when given", async () => {
    const { client, sent } = recordingClient(201, single);

    await client.projects.create({ name: "API", storageMode: "server", encryptionKey: "k".repeat(32) });

    expect(sent[0]?.data).toEqual({ name: "API", storage_mode: "server", encryption_key: "k".repeat(32) });
  });

  it("patches only the given fields", async () => {
    const { client, sent } = recordingClient(200, single);

    await expect(client.projects.update("api", { slug: "api-v2" })).resolves.toEqual(project);
    expect(sent).toEqual([{ method: "PATCH", url: "/api/v1/o/api", data: { slug: "api-v2" } }]);
  });

  it("deletes a project", async () => {
    const { client, sent } = recordingClient(204, "");

    await expect(client.projects.delete("api")).resolves.toBeUndefined();
    expect(sent).toEqual([{ method: "DELETE", url: "/api/v1/o/api" }]);
  });
});

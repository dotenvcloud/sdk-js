import { recordingClient } from "./helpers";

const attributes = {
  id: 9,
  name: "Production",
  slug: "production",
  status: "Production",
  description: null,
  is_production: true,
  api_access_count: 12,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-02T00:00:00+00:00",
};

const environment = {
  id: "9",
  name: "Production",
  slug: "production",
  status: "Production",
  description: null,
  isProduction: true,
  apiAccessCount: 12,
  createdAt: "2026-01-01T00:00:00+00:00",
  updatedAt: "2026-01-02T00:00:00+00:00",
};

const single = { data: { type: "environments", id: "9", attributes } };

describe("environments", () => {
  it("lists a target's environments", async () => {
    const { client, sent } = recordingClient(200, { data: [{ type: "environments", attributes }] });

    await expect(client.environments.list("api", "web")).resolves.toEqual([environment]);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/api/web/environments" }]);
  });

  it("gets an environment", async () => {
    const { client, sent } = recordingClient(200, single);

    await expect(client.environments.get("api", "web", "production")).resolves.toEqual(environment);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/api/web/production" }]);
  });

  it("creates an environment", async () => {
    const { client, sent } = recordingClient(201, single);

    await client.environments.create("api", "web", { name: "Production", status: "Production" });

    expect(sent).toEqual([
      { method: "POST", url: "/api/v1/o/api/web/environments", data: { name: "Production", status: "Production" } },
    ]);
  });

  it("patches only the given fields", async () => {
    const { client, sent } = recordingClient(200, single);

    await client.environments.update("api", "web", "production", { description: "live" });

    expect(sent).toEqual([{ method: "PATCH", url: "/api/v1/o/api/web/production", data: { description: "live" } }]);
  });

  it("deletes an environment", async () => {
    const { client, sent } = recordingClient(204, "");

    await client.environments.delete("api", "web", "production");

    expect(sent).toEqual([{ method: "DELETE", url: "/api/v1/o/api/web/production" }]);
  });
});

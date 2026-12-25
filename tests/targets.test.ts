import { recordingClient } from "./helpers";

const attributes = {
  id: 3,
  name: "Web",
  slug: "web",
  description: "frontend",
  api_access_count: 0,
  environment_count: 2,
  secret_count: 1,
  created_at: "2026-01-01T00:00:00+00:00",
  updated_at: "2026-01-02T00:00:00+00:00",
};

const target = {
  id: "3",
  name: "Web",
  slug: "web",
  description: "frontend",
  apiAccessCount: 0,
  environmentCount: 2,
  secretCount: 1,
  createdAt: "2026-01-01T00:00:00+00:00",
  updatedAt: "2026-01-02T00:00:00+00:00",
};

const single = { data: { type: "targets", id: "3", attributes } };

describe("targets", () => {
  it("lists a project's targets", async () => {
    const { client, sent } = recordingClient(200, { data: [{ type: "targets", attributes }] });

    await expect(client.targets.list("api", { perPage: 5 })).resolves.toEqual([target]);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/api/targets?per_page=5" }]);
  });

  it("gets a target", async () => {
    const { client, sent } = recordingClient(200, single);

    await expect(client.targets.get("api", "web")).resolves.toEqual(target);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/o/api/web" }]);
  });

  it("creates a target", async () => {
    const { client, sent } = recordingClient(201, single);

    await expect(client.targets.create("api", { name: "Web", description: "frontend" })).resolves.toEqual(target);
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/o/api/targets", data: { name: "Web", description: "frontend" } }]);
  });

  it("patches only the given fields", async () => {
    const { client, sent } = recordingClient(200, single);

    await client.targets.update("api", "web", { name: "Website", slug: "site" });

    expect(sent).toEqual([{ method: "PATCH", url: "/api/v1/o/api/web", data: { name: "Website", slug: "site" } }]);
  });

  it("deletes a target", async () => {
    const { client, sent } = recordingClient(204, "");

    await client.targets.delete("api", "web");

    expect(sent).toEqual([{ method: "DELETE", url: "/api/v1/o/api/web" }]);
  });
});

import { ErrorCodes, ValidationError } from "../src";
import { recordingClient } from "./helpers";

const resource = {
  type: "organizations",
  id: "01JORG",
  attributes: {
    name: "Acme",
    slug: "acme",
    plan_name: "free",
    status: "active",
    created_at: "2026-01-01T00:00:00+00:00",
    updated_at: "2026-01-02T00:00:00+00:00",
  },
  relationships: { owner: { data: { type: "users", id: "1" } } },
};

const organization = {
  id: "01JORG",
  name: "Acme",
  slug: "acme",
  planName: "free",
  status: "active",
  createdAt: "2026-01-01T00:00:00+00:00",
  updatedAt: "2026-01-02T00:00:00+00:00",
};

describe("organizations", () => {
  it("lists organizations without a client organization", async () => {
    const { client, sent } = recordingClient(200, { data: [resource] }, "");

    await expect(client.organizations.list()).resolves.toEqual([organization]);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/organizations" }]);
  });

  it("gets an organization by ULID", async () => {
    const { client, sent } = recordingClient(200, { data: resource });

    await expect(client.organizations.get("01JORG")).resolves.toEqual(organization);
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/organizations/01JORG" }]);
  });

  it("creates an organization", async () => {
    const { client, sent } = recordingClient(201, { data: resource }, "");

    await expect(client.organizations.create({ name: "Acme" })).resolves.toEqual(organization);
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/organizations", data: { name: "Acme" } }]);
  });

  it("renames an organization", async () => {
    const { client, sent } = recordingClient(200, { data: resource });

    await client.organizations.update("01JORG", { name: "Acme Inc" });

    expect(sent).toEqual([{ method: "PATCH", url: "/api/v1/organizations/01JORG", data: { name: "Acme Inc" } }]);
  });

  it("deletes an organization", async () => {
    const { client, sent } = recordingClient(204, "");

    await client.organizations.delete("01JORG");

    expect(sent).toEqual([{ method: "DELETE", url: "/api/v1/organizations/01JORG" }]);
  });

  it("rejects an empty id without sending a request", async () => {
    const { client, sent } = recordingClient(200, {});

    await expect(client.organizations.get("")).rejects.toBeInstanceOf(ValidationError);
    await expect(client.organizations.delete("")).rejects.toMatchObject({ code: ErrorCodes.INVALID_ARGUMENT, errors: { id: ["id is required"] } });
    expect(sent).toEqual([]);
  });
});

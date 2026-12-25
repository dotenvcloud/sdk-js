import { recordingClient } from "./helpers";

describe("user", () => {
  it("gets the authenticated user and their organizations", async () => {
    const { client, sent } = recordingClient(
      200,
      {
        data: {
          type: "users",
          id: "1",
          attributes: {
            name: "Ada",
            email: "ada@example.com",
            created_at: "2026-01-01T00:00:00+00:00",
            updated_at: "2026-01-02T00:00:00+00:00",
            is_verified: true,
          },
          relationships: { organizations: { data: [{ type: "organizations", id: "01JORG" }] } },
        },
        included: [{ type: "organizations", id: "01JORG", attributes: { ulid: "01JORG", name: "Acme", slug: "acme", role: "owner" } }],
      },
      "",
    );

    await expect(client.user.get()).resolves.toEqual({
      user: {
        id: "1",
        name: "Ada",
        email: "ada@example.com",
        createdAt: "2026-01-01T00:00:00+00:00",
        updatedAt: "2026-01-02T00:00:00+00:00",
        isVerified: true,
      },
      organizations: [{ id: "01JORG", ulid: "01JORG", name: "Acme", slug: "acme", role: "owner" }],
    });
    expect(sent).toEqual([{ method: "GET", url: "/api/v1/user" }]);
  });
});

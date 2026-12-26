import { recordingClient } from "./helpers";

describe("secrets.store", () => {
  it("returns the stored level", async () => {
    const body = {
      data: { type: "secrets", level: "environment", source: "production", bytes: 42 },
      message: "Secrets stored successfully.",
    };
    const { client, sent } = recordingClient(200, body);

    const result = await client.secrets.store("api", "C", { target: "web", environment: "production" });

    expect(result).toEqual(body);
    expect(result.data.level).toBe("environment");
    expect(result.data.bytes).toBe(42);
    expect(sent).toEqual([
      { method: "POST", url: "/api/v1/o/secrets/store", data: { project: "api", target: "web", environment: "production", content: "C" } },
    ]);
  });
});

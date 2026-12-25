import { recordingClient } from "./helpers";

describe("secrets.retrieve", () => {
  it("reads each level as stored by default", async () => {
    const body = {
      data: { type: "secrets", attributes: { encrypted: true, format: "env", levels: { project: { encrypted: true, content: "c", source: "project" } } } },
      meta: { merged: "false", action: "read" },
    };
    const { client, sent } = recordingClient(200, body);

    await expect(client.secrets.retrieve("api")).resolves.toEqual(body);
    expect(sent).toEqual([{ method: "POST", url: "/api/v1/o/secrets/retrieve", data: { project: "api", action: "read" } }]);
  });

  it("asks the server to decrypt and merge", async () => {
    const { client, sent } = recordingClient(200, { data: { type: "secrets", attributes: { encrypted: false, format: "env", content: "A=1" } }, meta: {} });

    const result = await client.secrets.retrieve("api", { target: "web", environment: "production", action: "decrypt", merge: true });

    expect(result.data.attributes.content).toBe("A=1");
    expect(sent[0]?.data).toEqual({ project: "api", target: "web", environment: "production", action: "decrypt", merge: "true" });
  });

  it("sends merge both", async () => {
    const { client, sent } = recordingClient(200, { data: {}, meta: {} });

    await client.secrets.retrieve("api", { action: "decrypt", merge: "both" });

    expect(sent[0]?.data).toMatchObject({ merge: "both" });
  });
});

import { Client, ErrorCodes } from "../src";

function recordingClient(data: unknown): { client: Client; urls: string[] } {
  const client = new Client({ apiKey: "k", organization: "o" });
  const urls: string[] = [];
  jest.spyOn(client.http, "request").mockImplementation(async (config) => {
    urls.push(`${config.method} ${config.url}`);
    return { status: 200, data, headers: {} } as never;
  });
  return { client, urls };
}

const hierarchy = {
  data: {
    type: "secrets",
    attributes: {
      encrypted: true,
      format: "env",
      levels: { project: { encrypted: true, content: "cipher", source: "project" } },
    },
  },
  meta: { merged: "false" },
};

describe("secrets.get", () => {
  it("reads a project's levels", async () => {
    const { client, urls } = recordingClient(hierarchy);

    const result = await client.secrets.get("app");

    expect(urls).toEqual(["GET /api/v1/o/app/secrets"]);
    expect(result.data.attributes.levels?.project?.content).toBe("cipher");
  });

  it("reads a target and an environment", async () => {
    const { client, urls } = recordingClient(hierarchy);

    await client.secrets.get("app", { target: "production" });
    await client.secrets.get("app", { target: "production", environment: "api" });

    expect(urls).toEqual(["GET /api/v1/o/app/production/secrets", "GET /api/v1/o/app/production/api/secrets"]);
  });
});

function keyResponse(key: Record<string, unknown>): unknown {
  return { data: { id: "k1", attributes: { content: JSON.stringify({ key }) } } };
}

describe("encryptionKeys.get", () => {
  it("returns the client-managed descriptor's proof parameters", async () => {
    const { client, urls } = recordingClient(
      keyResponse({ managed: "client", version: 3, hint: "laptop", key_check_salt: "c2FsdA==", key_check_iterations: 600000 }),
    );

    const descriptor = await client.encryptionKeys.get("app");

    expect(urls).toEqual(["GET /api/v1/o/app/encryption-key"]);
    expect(descriptor).toEqual({
      managed: "client",
      version: 3,
      hint: "laptop",
      keyCheckSalt: "c2FsdA==",
      keyCheckIterations: 600000,
    });
  });

  it("returns the server-managed key", async () => {
    const { client } = recordingClient(keyResponse({ managed: "server", key: "server-key", version: 1 }));

    const descriptor = await client.encryptionKeys.get("app");

    expect(descriptor.managed).toBe("server");
    expect(descriptor.key).toBe("server-key");
  });

  it("rejects a descriptor that is not JSON", async () => {
    const { client } = recordingClient({ data: { id: "k1", attributes: { content: "not json" } } });

    await expect(client.encryptionKeys.get("app")).rejects.toMatchObject({ code: ErrorCodes.INVALID_RESPONSE });
  });
});

describe("secrets.get level ids", () => {
  it("exposes each level's secret id", async () => {
    const { client } = recordingClient({
      data: {
        type: "secrets",
        attributes: {
          encrypted: true,
          format: "env",
          levels: {
            project: { id: 4, encrypted: true, content: "c1", source: "project" },
            target: { id: 9, encrypted: true, content: "c2", source: "target" },
          },
        },
      },
      meta: {},
    });

    const { data } = await client.secrets.get("app", { target: "web" });

    expect(data.attributes.levels?.project?.id).toBe(4);
    expect(data.attributes.levels?.target?.id).toBe(9);
  });
});

/** @jest-environment ./tests/browserEnvironment.ts */
import { createServer, IncomingHttpHeaders, Server } from "node:http";
import { AddressInfo } from "node:net";
import { Client } from "../src";
import { decryptWithDataKey, deriveDataKey, deriveKeyProof, encryptWithDataKey } from "../src/encryption";

const SALT = "AAAAAAAAAAAAAAAAAAAAAA==";
const KEY = "my-secret-key";
const EXPECTED_DATA_KEY = "63b130/bcmRACdUDPor1auEY8TlSGiqtxAJOatrrznw=";

describe("in a browser environment", () => {
  test("Node's Buffer is not available", () => {
    expect(typeof document).toBe("object");
    expect("Buffer" in globalThis).toBe(false);
  });

  test("the data key matches the cross-SDK vector", async () => {
    const dataKey = await deriveDataKey(KEY, SALT, 600000);
    expect(btoa(String.fromCharCode(...dataKey))).toBe(EXPECTED_DATA_KEY);
  });

  test("encryption round-trips and key proofs derive", async () => {
    const dataKey = await deriveDataKey(KEY, SALT, 600000);
    const cipher = await encryptWithDataKey("FOO=bar", dataKey);

    expect(await decryptWithDataKey(cipher, dataKey)).toBe("FOO=bar");
    expect(await deriveKeyProof(KEY, SALT, 600000)).toMatch(/^v2:/);
  });

  describe("the client", () => {
    let server: Server;
    let received: IncomingHttpHeaders | undefined;

    beforeAll(async () => {
      server = createServer((req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Headers", "Authorization, Accept, X-API-Version");
        if (req.method === "OPTIONS") {
          res.writeHead(204).end();
          return;
        }
        received = req.headers;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ data: { type: "users", id: "u1", attributes: { name: "Ada" } } }));
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    });

    afterAll(async () => {
      await new Promise((resolve) => server.close(resolve));
    });

    test("sends requests through XMLHttpRequest without a User-Agent of its own", async () => {
      const open = jest.spyOn(XMLHttpRequest.prototype, "open");
      const { port } = server.address() as AddressInfo;
      const client = new Client({ apiKey: "k", baseUrl: `http://127.0.0.1:${port}` });

      const { user } = await client.user.get();

      expect(user.name).toBe("Ada");
      expect(open).toHaveBeenCalled();
      expect(received?.authorization).toBe("Bearer k");
      expect(received?.["x-api-version"]).toBe("1");
      expect(received?.["user-agent"]).not.toMatch(/dotenv-js-sdk/);
    });
  });
});

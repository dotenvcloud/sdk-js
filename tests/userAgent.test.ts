import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "../src";
import { VERSION } from "../src/version";

async function sentUserAgent(client: Client): Promise<unknown> {
  let sent: unknown;
  client.http.defaults.adapter = async (config) => {
    sent = config.headers?.["User-Agent"];
    return { status: 200, statusText: "OK", data: {}, headers: {}, config };
  };
  await client.request("GET", "/x");
  return sent;
}

describe("User-Agent", () => {
  it("names the SDK and its version", async () => {
    await expect(sentUserAgent(new Client({ apiKey: "k", organization: "o" }))).resolves.toBe(`dotenv-js-sdk/${VERSION}`);
  });

  it("can be overridden", async () => {
    await expect(sentUserAgent(new Client({ apiKey: "k", organization: "o", userAgent: "my-app/2.0" }))).resolves.toBe("my-app/2.0");
  });

  it("matches the package version", () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8")) as { version: string };

    expect(VERSION).toBe(pkg.version);
  });
});

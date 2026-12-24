import { inspect } from "node:util";
import { Client } from "../src";

const KEY = "dk_live_secret_123";

describe("API key handling", () => {
  it("does not show the API key when the client is inspected or serialised", () => {
    const client = new Client({ apiKey: KEY, organization: "o" });

    expect(inspect(client, { depth: 10 })).not.toContain(KEY);
    expect(JSON.stringify(client.http.defaults.headers)).not.toContain(KEY);
  });

  it("still sends the API key as a bearer token", async () => {
    const client = new Client({ apiKey: KEY, organization: "o" });
    let sent: unknown;
    client.http.defaults.adapter = async (config) => {
      sent = config.headers?.Authorization;
      return { status: 200, statusText: "OK", data: {}, headers: {}, config };
    };

    await client.request("GET", "/x");

    expect(sent).toBe(`Bearer ${KEY}`);
  });
});

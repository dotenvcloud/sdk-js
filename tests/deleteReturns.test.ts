import { Client } from "../src";

function clientReturning(data: unknown): Client {
  const client = new Client({ apiKey: "k", organization: "o" });
  jest.spyOn(client.http, "request").mockResolvedValue({ status: 200, data, headers: {} } as never);
  return client;
}

describe("delete calls", () => {
  it("secrets.delete resolves to nothing, like the PHP and Go SDKs", async () => {
    await expect(clientReturning({ data: { deleted: true } }).secrets.delete("app")).resolves.toBeUndefined();
  });

  it("secretVersions.delete resolves to nothing", async () => {
    await expect(clientReturning({ data: { deleted: true } }).secretVersions.delete("7")).resolves.toBeUndefined();
  });
});

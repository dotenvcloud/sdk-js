import { Client, ApiError, ErrorCodes } from "../src";

function clientWithResponse(status: number, data: unknown): Client {
  const client = new Client({ apiKey: "k", organization: "o" });
  jest.spyOn(client.http, "request").mockResolvedValue({ status, data } as never);
  return client;
}

describe("Client", () => {
  it("applies a default request timeout", () => {
    const client = new Client({ apiKey: "k", organization: "o" });

    expect(client.http.defaults.timeout).toBe(30_000);
  });

  it("accepts a custom request timeout", () => {
    const client = new Client({ apiKey: "k", organization: "o", timeout: 5_000 });

    expect(client.http.defaults.timeout).toBe(5_000);
  });

  it("rejects a successful response whose body is not JSON", async () => {
    const client = clientWithResponse(200, "<html>gateway</html>");

    await expect(client.secretVersions.get("1")).rejects.toMatchObject({
      code: ErrorCodes.INVALID_RESPONSE,
      status: 200,
    });
    await expect(client.secretVersions.get("1")).rejects.toBeInstanceOf(ApiError);
  });

  it("accepts an empty body on 204", async () => {
    const client = clientWithResponse(204, "");

    await expect(client.secretVersions.delete("1")).resolves.toBeUndefined();
  });

  it("returns a JSON body on success", async () => {
    const client = clientWithResponse(200, { data: { id: "1" } });

    await expect(client.secretVersions.get("1")).resolves.toEqual({ data: { id: "1" } });
  });
});

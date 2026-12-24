import { Client, ApiError } from "../src";

type Reply = { status: number; data?: unknown; headers?: Record<string, string> } | Error;

function clientWithReplies(...replies: Reply[]): { client: Client; calls: () => number } {
  const client = new Client({ apiKey: "k", organization: "o" });
  const spy = jest.spyOn(client.http, "request");
  for (const reply of replies) {
    if (reply instanceof Error) {
      spy.mockRejectedValueOnce(reply);
    } else {
      spy.mockResolvedValueOnce({ data: {}, headers: {}, ...reply } as never);
    }
  }
  return { client, calls: () => spy.mock.calls.length };
}

describe("Client retries", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("retries a GET after a 503", async () => {
    const { client, calls } = clientWithReplies({ status: 503 }, { status: 200, data: { ok: true } });

    const result = client.request("GET", "/x");
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(result).resolves.toEqual({ ok: true });
    expect(calls()).toBe(2);
  });

  it("does not retry a POST after a 503", async () => {
    const { client, calls } = clientWithReplies({ status: 503 }, { status: 200 });

    await expect(client.request("POST", "/x", {})).rejects.toMatchObject({ status: 503 });
    expect(calls()).toBe(1);
  });

  it("retries a POST after a 429, waiting for Retry-After", async () => {
    const { client, calls } = clientWithReplies(
      { status: 429, headers: { "retry-after": "2" } },
      { status: 200, data: { ok: true } },
    );

    const result = client.request("POST", "/x", {});
    await jest.advanceTimersByTimeAsync(1_900);
    expect(calls()).toBe(1);
    await jest.advanceTimersByTimeAsync(200);

    await expect(result).resolves.toEqual({ ok: true });
    expect(calls()).toBe(2);
  });

  it("caps a long Retry-After at 30 seconds", async () => {
    const { client, calls } = clientWithReplies(
      { status: 429, headers: { "retry-after": "86400" } },
      { status: 200, data: { ok: true } },
    );

    const result = client.request("GET", "/x");
    await jest.advanceTimersByTimeAsync(30_000);

    await expect(result).resolves.toEqual({ ok: true });
    expect(calls()).toBe(2);
  });

  it("gives up after three retries", async () => {
    const { client, calls } = clientWithReplies(
      { status: 500 },
      { status: 502 },
      { status: 503 },
      { status: 504 },
      { status: 200 },
    );

    const result = client.request("GET", "/x");
    const settled = expect(result).rejects.toMatchObject({ status: 504 });
    await jest.advanceTimersByTimeAsync(60_000);

    await settled;
    expect(calls()).toBe(4);
  });

  it.each(["HEAD", "OPTIONS", "PUT", "DELETE"])("retries a %s after a 500", async (method) => {
    const { client, calls } = clientWithReplies({ status: 500 }, { status: 200, data: { ok: true } });

    const result = client.request(method, "/x");
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(result).resolves.toEqual({ ok: true });
    expect(calls()).toBe(2);
  });

  it.each([
    ["PATCH", 503],
    ["POST", 500],
    ["GET", 501],
  ])("does not retry a %s after a %i", async (method, status) => {
    const { client, calls } = clientWithReplies({ status }, { status: 200 });

    await expect(client.request(method, "/x", {})).rejects.toMatchObject({ status });
    expect(calls()).toBe(1);
  });

  it("waits at least a second before the first retry", async () => {
    const { client, calls } = clientWithReplies({ status: 503 }, { status: 200, data: { ok: true } });

    const result = client.request("GET", "/x");
    await jest.advanceTimersByTimeAsync(990);
    expect(calls()).toBe(1);
    await jest.advanceTimersByTimeAsync(300);

    await expect(result).resolves.toEqual({ ok: true });
    expect(calls()).toBe(2);
  });

  it("retries a GET after a network error but not a POST", async () => {
    const get = clientWithReplies(new Error("socket hang up"), { status: 200, data: { ok: true } });
    const getResult = get.client.request("GET", "/x");
    await jest.advanceTimersByTimeAsync(10_000);
    await expect(getResult).resolves.toEqual({ ok: true });

    const post = clientWithReplies(new Error("socket hang up"), { status: 200 });
    await expect(post.client.request("POST", "/x", {})).rejects.toBeInstanceOf(ApiError);
    expect(post.calls()).toBe(1);
  });

  it("can be turned off", async () => {
    const client = new Client({ apiKey: "k", organization: "o", maxRetries: 0 });
    const spy = jest.spyOn(client.http, "request").mockResolvedValue({ status: 503, data: {}, headers: {} } as never);

    await expect(client.request("GET", "/x")).rejects.toMatchObject({ status: 503 });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

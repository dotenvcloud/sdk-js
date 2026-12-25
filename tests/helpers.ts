import { Client } from "../src";

export interface SentRequest {
  method?: string;
  url?: string;
  data?: unknown;
}

/** A client whose every request is recorded and answered with the given status and body. */
export function recordingClient(status: number, data: unknown, organization = "o"): { client: Client; sent: SentRequest[] } {
  const client = new Client({ apiKey: "k", organization });
  const sent: SentRequest[] = [];
  jest.spyOn(client.http, "request").mockImplementation(async (config) => {
    sent.push({ method: config.method, url: config.url, data: config.data });
    return { status, data, headers: {} } as never;
  });
  return { client, sent };
}

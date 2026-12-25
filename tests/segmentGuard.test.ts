import { ErrorCodes, ValidationError } from "../src";
import { recordingClient } from "./helpers";

describe("path segment guard", () => {
  const { client, sent } = recordingClient(200, {});

  it.each([
    ["projects.get", () => client.projects.get(""), { project: ["project is required"] }],
    ["projects.delete", () => client.projects.delete(""), { project: ["project is required"] }],
    ["targets.list", () => client.targets.list(""), { project: ["project is required"] }],
    ["targets.delete", () => client.targets.delete("api", ""), { target: ["target is required"] }],
    ["environments.update", () => client.environments.update("api", "", "", {}), { target: ["target is required"], environment: ["environment is required"] }],
    ["environments.delete", () => client.environments.delete("api", "web", ""), { environment: ["environment is required"] }],
  ])("rejects %s with an empty segment without sending a request", async (_name, call, errors) => {
    const error = await call().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ code: ErrorCodes.MISSING_ARGUMENT, status: 0, errors });
    expect(sent).toEqual([]);
  });
});

import { ErrorCodes, ValidationError } from "../src";
import { recordingClient } from "./helpers";

const required = (name: string) => ({ [name]: [`${name} is required`] });
const dots = (name: string) => ({ [name]: [`${name} must not be "." or ".."`] });

describe("path segment guard", () => {
  const { client, sent } = recordingClient(200, {});

  it.each([
    ["projects.get", () => client.projects.get(""), required("project")],
    ["projects.delete", () => client.projects.delete(".."), dots("project")],
    ["targets.list", () => client.targets.list(""), required("project")],
    ["targets.delete", () => client.targets.delete("api", ".."), dots("target")],
    ["environments.update", () => client.environments.update("api", "", "", {}), required("target")],
    ["environments.delete", () => client.environments.delete("api", "web", "."), dots("environment")],
    ["secrets.get", () => client.secrets.get(".."), dots("project")],
    ["secrets.get without target", () => client.secrets.get("api", { environment: "production" }), { target: ["target is required with environment"] }],
    ["secretVersions.get", () => client.secretVersions.get(".."), dots("versionId")],
    ["encryptionKeys.rotate", () => client.encryptionKeys.rotate(""), required("project")],
    ["organizations.delete", () => client.organizations.delete(".."), dots("id")],
    ["apiKeys.delete", () => client.apiKeys.delete("01JORG", ""), required("keyId")],
    ["apiKeys.rotate", () => client.apiKeys.rotate("..", "01JKEY"), dots("organization")],
  ])("rejects %s without sending a request", async (_name, call, errors) => {
    const error = await call().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ code: ErrorCodes.INVALID_ARGUMENT, status: 0, errors });
    expect(sent).toEqual([]);
  });
});

describe("path segment encoding", () => {
  it("cannot reach another endpoint through a segment", async () => {
    const { client, sent } = recordingClient(204, "");

    await client.projects.delete("../organizations/ORG");
    await client.targets.delete("p", "a?b#c");

    expect(sent).toEqual([
      { method: "DELETE", url: "/api/v1/o/..%2Forganizations%2FORG" },
      { method: "DELETE", url: "/api/v1/o/p/a%3Fb%23c" },
    ]);
  });

  it("rejects a dot-segment organization", async () => {
    const { client, sent } = recordingClient(200, {}, "..");

    await expect(client.projects.list()).rejects.toMatchObject({ code: ErrorCodes.INVALID_ARGUMENT, errors: dots("organization") });
    expect(sent).toEqual([]);
  });
});

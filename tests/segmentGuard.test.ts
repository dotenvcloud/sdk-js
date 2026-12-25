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
    ["secretVersions.get", () => client.secretVersions.get(".."), { versionId: ["versionId must be a positive integer"] }],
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

describe("path segment characters", () => {
  const { client, sent } = recordingClient(204, "");
  const chars = (name: string) => ({ [name]: [`${name} must not contain /, \\, ?, # or %`] });

  it.each([
    ["../organizations/X", chars("project")],
    ["app/prod", chars("project")],
    ["app%2Fprod", chars("project")],
    ["app\\prod", chars("project")],
    ["app#prod", chars("project")],
    [".", dots("project")],
    ["", required("project")],
  ])("rejects project %j", async (value, errors) => {
    await expect(client.projects.delete(value as string)).rejects.toMatchObject({ code: ErrorCodes.INVALID_ARGUMENT, status: 0, errors });
    expect(sent).toEqual([]);
  });

  it.each(["5?force=1", "0", "-1", "1.5", "..", "", "abc"])("rejects version id %j", async (versionId) => {
    await expect(client.secretVersions.delete(versionId)).rejects.toMatchObject({
      code: ErrorCodes.INVALID_ARGUMENT,
      errors: { versionId: ["versionId must be a positive integer"] },
    });
    expect(sent).toEqual([]);
  });

  it("encodes the characters it allows", async () => {
    await client.projects.delete("my app ü");
    await client.secretVersions.delete(42, { force: true });

    expect(sent).toEqual([
      { method: "DELETE", url: "/api/v1/o/my%20app%20%C3%BC" },
      { method: "DELETE", url: "/api/v1/o/secrets/versions/42?force=1" },
    ]);
  });

  it("rejects a dot-segment organization", async () => {
    const dotted = recordingClient(200, {}, "..");

    await expect(dotted.client.projects.list()).rejects.toMatchObject({ code: ErrorCodes.INVALID_ARGUMENT, errors: dots("organization") });
    expect(dotted.sent).toEqual([]);
  });
});

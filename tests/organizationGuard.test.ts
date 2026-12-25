import { Client, ErrorCodes, ValidationError } from "../src";

describe("organization guard", () => {
  const client = new Client({ apiKey: "k", organization: "" });
  const spy = jest.spyOn(client.http, "request");

  it.each([
    ["secrets.get", () => client.secrets.get("p")],
    ["secrets.store", () => client.secrets.store("p", "c")],
    ["secrets.delete", () => client.secrets.delete("p")],
    ["secretVersions.list", () => client.secretVersions.list("p")],
    ["secretVersions.get", () => client.secretVersions.get(1)],
    ["encryptionKeys.get", () => client.encryptionKeys.get("p")],
    ["encryptionKeys.rotate", () => client.encryptionKeys.rotate("p")],
    ["projects.list", () => client.projects.list()],
    ["targets.create", () => client.targets.create("p", { name: "t" })],
    ["environments.delete", () => client.environments.delete("p", "t", "e")],
  ])("rejects %s without sending a request", async (_name, call) => {
    const error = await call().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({
      code: ErrorCodes.ORGANIZATION_REQUIRED,
      status: 0,
      errors: { organization: ["organization context is required"] },
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it("accepts a client with no organization", () => {
    expect(new Client({ apiKey: "k" }).organization).toBe("");
  });
});

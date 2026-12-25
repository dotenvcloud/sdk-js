import { recordingClient } from "./helpers";

describe("encryptionKeys.rotateClientKeys", () => {
  it("posts the re-encrypted secrets and the new key's proof", async () => {
    const { client, sent } = recordingClient(200, {
      success: true,
      message: "Encryption key rotated successfully",
      data: { count: 2, new_key_version: "3", history_policy: "re_encrypt", reencrypt_progress_id: 11 },
    });

    const result = await client.encryptionKeys.rotateClientKeys("api", {
      secrets: [
        { id: 1, content: "c1" },
        { id: 2, content: "c2" },
      ],
      keyCheck: "v2:proof",
      keyCheckSalt: "c2FsdA==",
      keyCheckIterations: 600000,
      historyPolicy: "re_encrypt",
    });

    expect(result).toEqual({ count: 2, newKeyVersion: "3", historyPolicy: "re_encrypt", reencryptProgressId: 11 });
    expect(sent).toEqual([
      {
        method: "POST",
        url: "/api/v1/o/api/secrets/rotate-client-keys",
        data: {
          secrets: [
            { id: 1, content: "c1" },
            { id: 2, content: "c2" },
          ],
          key_check: "v2:proof",
          key_check_salt: "c2FsdA==",
          key_check_iterations: 600000,
          history_policy: "re_encrypt",
        },
      },
    ]);
  });

  it("leaves the history policy to the server when unset", async () => {
    const { client, sent } = recordingClient(200, { success: true, data: {} });

    await client.encryptionKeys.rotateClientKeys("api", { secrets: [{ id: 1, content: "c" }], keyCheck: "v2:p", keyCheckSalt: "s", keyCheckIterations: 1 });

    expect((sent[0]?.data as Record<string, unknown>).history_policy).toBeUndefined();
  });
});

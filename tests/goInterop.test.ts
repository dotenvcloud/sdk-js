import { decryptWithLegacyProjectKey, decryptWithProjectKey, deriveLegacyKeyProof } from "../src/encryption";

// Produced by the Go SDK: DeriveLegacyKeyProof(key, SALT, 1000) and EncryptWithProjectKey("FOO=bär", key).
const SALT = "AAECAwQFBgcICQoLDA0ODw==";
const GO = [
  ["test-key-123", "rGR5hfBuPBoUCs+vd4EddWcU6LZMCCoh5ceiMJXR1Lk=", "clXRd7Mp60vQsl8HRS8Zw/zAYmff87rP/zZTULjwACrZh7B4"],
  ["clé-secrète-ü-🔑", "aSPO7kClOoWna0rCkAyOoeiW8T07Hga5tuWnq7Hn49E=", "qcUFd1AeHQ06CH5aFhlCaheq9+c/C3rjsp/VuJKmWYLVPVjg"],
  ["é".repeat(31), "lyljmP0mD+60aWXAcj1JF8g+iyWCH46uDUZnb1cc6G8=", "axgxVwn6zJxCcSZdvZwy6O8U6L/uIaVRDHDXYMdCicUKPyVE"],
  ["🔑".repeat(16) + "x", "3MLcTM2PCf4E7gS3cobp3x2J7fHQAjoCDxDqqz+6poA=", "wBZphZ2eqPyr3J1n815/zH4CyUi733AkILEOZqh5BUlD/w9u"],
  ["x" + "🔑".repeat(16), "YPpKBJAS1kQh2eaRrzKBtuU48F8CQE0+lapz/ao+0r0=", "rHw8/bhQ/tTCENl4Lw7PJMBerBfR9pTWShWkORdnP8YVDNq0"],
] as const;

describe("Go SDK interop", () => {
  test.each(GO)("legacy proof and project key for %s match Go", async (key, legacyProof, projectCiphertext) => {
    expect(await deriveLegacyKeyProof(key, SALT, 1000)).toBe(legacyProof);
    expect(await decryptWithProjectKey(projectCiphertext, key)).toBe("FOO=bär");
    expect(await decryptWithLegacyProjectKey(projectCiphertext, key)).toBe("FOO=bär");
  });
});

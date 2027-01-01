import {
  decryptWithDataKey,
  decryptWithLegacyProjectKey,
  decryptWithProjectKey,
  deriveDataKey,
  encryptWithDataKey,
  encryptWithProjectKey,
} from "../src/encryption";
import { DecryptionError } from "../src";

const KEY = "my-secret-key";
const dataKey = new Uint8Array(32).fill(7);
const otherDataKey = new Uint8Array(32).fill(8);

function tamper(cipher: string, index: number): string {
  const bytes = Uint8Array.from(atob(cipher), (c) => c.charCodeAt(0));
  bytes[index] = (bytes[index] ?? 0) ^ 0x01;
  return btoa(String.fromCharCode(...bytes));
}

function bytesOfLength(length: number): string {
  return btoa(String.fromCharCode(...new Uint8Array(length)));
}

describe("decrypting bad input", () => {
  test.each([
    ["the IV", 0],
    ["the ciphertext", 14],
    ["the tag", -1],
  ])("rejects a change to %s", async (_part, offset) => {
    const cipher = await encryptWithDataKey("FOO=bar", dataKey);
    const length = atob(cipher).length;

    await expect(decryptWithDataKey(tamper(cipher, (offset + length) % length), dataKey)).rejects.toMatchObject({
      name: "DecryptionError",
      cause: { name: "OperationError" },
    });
  });

  test("rejects a different data key", async () => {
    const cipher = await encryptWithDataKey("FOO=bar", dataKey);

    await expect(decryptWithDataKey(cipher, otherDataKey)).rejects.toMatchObject({ name: "DecryptionError", cause: { name: "OperationError" } });
  });

  test("rejects a different project key", async () => {
    const cipher = await encryptWithProjectKey("FOO=bar", KEY);

    await expect(decryptWithProjectKey(cipher, "another-key")).rejects.toMatchObject({ name: "DecryptionError", cause: { name: "OperationError" } });
  });

  test("rejects input shorter than IV and tag", async () => {
    await expect(decryptWithDataKey(bytesOfLength(27), dataKey)).rejects.toThrow(new DecryptionError("Invalid encrypted data format"));
    await expect(decryptWithDataKey("", dataKey)).rejects.toBeInstanceOf(DecryptionError);
  });

  test("treats IV and tag with no ciphertext as a failed decryption", async () => {
    await expect(decryptWithDataKey(bytesOfLength(28), dataKey)).rejects.toMatchObject({ name: "DecryptionError", cause: { name: "OperationError" } });
  });

  test("rejects input that is not base64", async () => {
    await expect(decryptWithDataKey("not base64!", dataKey)).rejects.toMatchObject({ name: "DecryptionError", cause: { name: "InvalidCharacterError" } });
  });

  test("rejects a data key that is not 32 bytes", async () => {
    const cipher = await encryptWithDataKey("FOO=bar", dataKey);

    await expect(decryptWithDataKey(cipher, new Uint8Array(16))).rejects.toThrow("Data key must be 32 bytes");
    await expect(decryptWithDataKey(cipher, new Uint8Array(33))).rejects.toThrow("Data key must be 32 bytes");
    await expect(encryptWithDataKey("FOO=bar", new Uint8Array(16))).rejects.toThrow("Data key must be 32 bytes");
    await expect(encryptWithDataKey("FOO=bar", new Uint8Array(33))).rejects.toThrow("Data key must be 32 bytes");
  });

  test("rejects an empty key", async () => {
    const cipher = await encryptWithProjectKey("FOO=bar", KEY);

    await expect(deriveDataKey("", "AAAAAAAAAAAAAAAAAAAAAA==", 1000)).rejects.toThrow("Encryption key must not be empty");
    await expect(decryptWithLegacyProjectKey(cipher, "")).rejects.toThrow("Project key must not be empty");
  });

  test("decryptWithLegacyProjectKey reads data written with the padded project key", async () => {
    const cipher = await encryptWithProjectKey("FOO=bar", KEY);

    expect(await decryptWithLegacyProjectKey(cipher, KEY)).toBe("FOO=bar");
  });
});

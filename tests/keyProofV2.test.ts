import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Client, ErrorCodes } from "../src";
import {
  decryptWithDataKey,
  decryptWithKey,
  deriveDataKey,
  deriveKeyProof,
  deriveKeyProofs,
  deriveLegacyKeyProof,
  encryptWithDataKey,
  encryptWithKey,
  verifyKeyProof,
} from "../src/encryption";

interface Vectors {
  salt_b64: string;
  iterations: number;
  cases: { name: string; key: string; data_key_b64: string; proof_v1_bytes: string; proof_v2: string }[];
}

const vectors: Vectors = JSON.parse(readFileSync(join(__dirname, "fixtures/key-proof-v2-vectors.json"), "utf8"));
const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");

describe("key proof v2 shared vectors", () => {
  test.each(vectors.cases.map((c) => [c.name, c] as const))("%s", async (_name, c) => {
    expect(b64(await deriveDataKey(c.key, vectors.salt_b64, vectors.iterations))).toBe(c.data_key_b64);
    expect(await deriveKeyProof(c.key, vectors.salt_b64, vectors.iterations)).toBe(c.proof_v2);
    expect(await deriveLegacyKeyProof(c.key, vectors.salt_b64, vectors.iterations)).toBe(c.proof_v1_bytes);
  });

  test("deriveKeyProofs returns only the v2 proof", async () => {
    const c = vectors.cases.find((x) => x.name === "ascii")!;

    expect(await deriveKeyProofs(c.key, vectors.salt_b64, vectors.iterations)).toEqual({ legacy: "", v2: c.proof_v2 });
  });

  test("verifyKeyProof accepts only a v2 proof", async () => {
    const c = vectors.cases.find((x) => x.name === "ascii")!;

    expect(await verifyKeyProof(c.key, vectors.salt_b64, vectors.iterations, c.proof_v2)).toBe(true);
    expect(await verifyKeyProof("wrong", vectors.salt_b64, vectors.iterations, c.proof_v2)).toBe(false);
    expect(await verifyKeyProof(c.key, vectors.salt_b64, vectors.iterations, c.proof_v1_bytes)).toBe(false);
  });
});

describe("encryptWithKey and decryptWithKey", () => {
  test.each(vectors.cases.map((c) => [c.name, c] as const))("%s uses the derived data key", async (_name, c) => {
    const dataKey = Uint8Array.from(Buffer.from(c.data_key_b64, "base64"));

    const cipher = await encryptWithKey("FOO=bär", c.key, vectors.salt_b64, vectors.iterations);

    expect(await decryptWithDataKey(cipher, dataKey)).toBe("FOO=bär");
    expect(await decryptWithKey(await encryptWithDataKey("FOO=bär", dataKey), c.key, vectors.salt_b64, vectors.iterations)).toBe(
      "FOO=bär",
    );
  });

  test("reject an empty key", async () => {
    await expect(encryptWithKey("FOO=bar", "", vectors.salt_b64, vectors.iterations)).rejects.toThrow("Encryption key must not be empty");
    await expect(decryptWithKey("AAAA", "", vectors.salt_b64, vectors.iterations)).rejects.toThrow("Encryption key must not be empty");
  });
});

describe("key proof v2 on the wire", () => {
  function capturingClient(): { client: Client; bodies: unknown[] } {
    const client = new Client({ apiKey: "k", organization: "o" });
    const bodies: unknown[] = [];
    jest.spyOn(client.http, "request").mockImplementation((async (opts: { data?: unknown }) => {
      bodies.push(opts.data);
      return { status: 200, data: { data: { updated: 1, remaining: 0 } } };
    }) as never);
    return { client, bodies };
  }

  test("omit key_proof unless a caller passes it", async () => {
    const { client, bodies } = capturingClient();
    await client.secrets.store("p", "C", { keyProofV2: "v2:NEW" });
    await client.encryptionKeys.submitReencrypted("p", [{ id: 1, content: "C" }], undefined, "v2:NEW");
    await client.encryptionKeys.submitReencrypted("p", [{ id: 1, content: "C" }], "", "v2:NEW");
    await client.secretVersions.restore(1, "C", undefined, "v2:NEW");
    await client.secretVersions.restore(1, "C", "", "v2:NEW");
    const proofs = await deriveKeyProofs("k", vectors.salt_b64, vectors.iterations);
    await client.secrets.store("p", "C", { keyProof: proofs.legacy, keyProofV2: "v2:NEW" });

    expect(bodies).toHaveLength(6);
    for (const body of bodies) {
      expect(body).not.toHaveProperty("key_proof");
      expect(body).toMatchObject({ key_proof_v2: "v2:NEW" });
    }
  });

  test("secrets.store sends key_proof_v2", async () => {
    const { client, bodies } = capturingClient();
    await client.secrets.store("p", "C", { keyProof: "LEGACY", keyProofV2: "v2:NEW" });
    expect(bodies[0]).toMatchObject({ key_proof: "LEGACY", key_proof_v2: "v2:NEW" });
  });

  test("encryptionKeys.submitReencrypted and secretVersions.restore send key_proof_v2", async () => {
    const { client, bodies } = capturingClient();
    await client.encryptionKeys.submitReencrypted("p", [{ id: 1, content: "C" }], "LEGACY", "v2:NEW");
    await client.secretVersions.restore(1, "C", "LEGACY", "v2:NEW");
    expect(bodies[0]).toMatchObject({ key_proof: "LEGACY", key_proof_v2: "v2:NEW" });
    expect(bodies[1]).toMatchObject({ key_proof: "LEGACY", key_proof_v2: "v2:NEW" });
  });

  test("encryptionKeys.submitReencrypted sends a v2 proof passed as keyProof as key_proof_v2", async () => {
    const { client, bodies } = capturingClient();
    await client.encryptionKeys.submitReencrypted("p", [{ id: 1, content: "C" }], "v2:NEW");
    expect(bodies[0]).not.toHaveProperty("key_proof");
    expect(bodies[0]).toMatchObject({ key_proof_v2: "v2:NEW" });
  });

  test("exposes the client-outdated error code", () => {
    expect(ErrorCodes.KEY_PROOF_CLIENT_OUTDATED).toBe("key_proof_client_outdated");
  });
});

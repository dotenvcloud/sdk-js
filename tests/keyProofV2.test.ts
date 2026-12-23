import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Client, ErrorCodes } from "../src";
import {
  deriveDataKey,
  deriveKeyProof,
  deriveKeyProofs,
  deriveLegacyKeyProof,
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
  });

  test("the pre-v2 proof is unchanged for ASCII keys", async () => {
    const c = vectors.cases.find((x) => x.name === "ascii")!;
    expect(await deriveLegacyKeyProof(c.key, vectors.salt_b64, vectors.iterations)).toBe(c.proof_v1_bytes);
  });

  test("deriveKeyProofs returns both formats and verifyKeyProof accepts either", async () => {
    const c = vectors.cases.find((x) => x.name === "ascii")!;
    const proofs = await deriveKeyProofs(c.key, vectors.salt_b64, vectors.iterations);

    expect(proofs).toEqual({ legacy: c.proof_v1_bytes, v2: c.proof_v2 });
    for (const stored of [proofs.legacy, proofs.v2]) {
      expect(await verifyKeyProof(c.key, vectors.salt_b64, vectors.iterations, stored)).toBe(true);
      expect(await verifyKeyProof("wrong", vectors.salt_b64, vectors.iterations, stored)).toBe(false);
    }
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

  test("exposes the client-outdated error code", () => {
    expect(ErrorCodes.KEY_PROOF_CLIENT_OUTDATED).toBe("key_proof_client_outdated");
  });
});

import { deriveKeyProof, generateKeyProof, KEY_PROOF_ITERATIONS, verifyKeyProof } from "../src/encryption";

const KEY = "clé-secrète-ü-🔑";

describe("generateKeyProof", () => {
  test("returns a random 16-byte salt and the matching v2 proof", async () => {
    const generated = await generateKeyProof(KEY);

    expect(Buffer.from(generated.salt, "base64")).toHaveLength(16);
    expect(generated.iterations).toBe(KEY_PROOF_ITERATIONS);
    expect(generated.proof).toBe(await deriveKeyProof(KEY, generated.salt, generated.iterations));
    expect((await generateKeyProof(KEY)).salt).not.toBe(generated.salt);
  });

  test("verifies a proof the Go SDK's GenerateKeyProof produced", async () => {
    const go = { salt: "wPxIW9iNezjCtLie02n3Fw==", proof: "v2:W/2swvlEpPE0ZLmh0oVqnVPc93nxaNf/hhwej/hT9t4=", iterations: 600000 };

    expect(await deriveKeyProof(KEY, go.salt, go.iterations)).toBe(go.proof);
    expect(await verifyKeyProof(KEY, go.salt, go.iterations, go.proof)).toBe(true);
  });
});

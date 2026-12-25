// Installs the packed package into a scratch project and checks that
// `import` gets the ESM build and `require` gets the CommonJS build.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const work = mkdtempSync(join(tmpdir(), "sdk-js-package-"));
const [{ filename }] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", work], { cwd: root, encoding: "utf8" }),
);
writeFileSync(join(work, "package.json"), JSON.stringify({ name: "consumer", private: true }));
execFileSync("npm", ["install", "--no-audit", "--no-fund", "--silent", join(work, filename)], { cwd: work });

const failures = [];
const check = (label, ok, detail) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${label}: ${detail}`);
    if (!ok) failures.push(label);
};

const consumer = join(work, "consumer.mjs");
writeFileSync(
    consumer,
    'const sdk = await import("@dotenvcloud/sdk");\n' +
        'console.log(JSON.stringify({ path: import.meta.resolve("@dotenvcloud/sdk"), client: typeof sdk.Client }));\n',
);
const esm = JSON.parse(execFileSync(process.execPath, [consumer], { cwd: work, encoding: "utf8" }));
check("import resolves to the ESM build", esm.path.endsWith("/dist/index.mjs"), esm.path);
check("import exposes Client", esm.client === "function", esm.client);

const require = createRequire(join(work, "consumer.cjs"));
const cjsPath = require.resolve("@dotenvcloud/sdk");
check("require resolves to the CommonJS build", cjsPath.endsWith("/dist/index.cjs"), cjsPath);
check("require exposes Client", typeof require("@dotenvcloud/sdk").Client === "function", "Client");

process.exit(failures.length === 0 ? 0 : 1);

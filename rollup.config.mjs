import typescript from "@rollup/plugin-typescript";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";

export default {
    input: "src/index.ts",
    output: [
        { file: "dist/index.js", format: "cjs", sourcemap: true },
        { file: "dist/index.esm.js", format: "esm", sourcemap: true },
    ],
    external: ["axios"],
    plugins: [
        resolve(),
        commonjs(),
        typescript({
            tsconfig: "./tsconfig.json",
            include: ["src/**/*.ts"],
            compilerOptions: { types: [] },
        }),
    ],
};

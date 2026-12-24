import typescript from "@rollup/plugin-typescript";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import { dts } from "rollup-plugin-dts";

export default [
    {
        input: "src/index.ts",
        output: [
            { file: "dist/index.cjs", format: "cjs", sourcemap: true },
            { file: "dist/index.mjs", format: "esm", sourcemap: true },
        ],
        external: ["axios"],
        plugins: [
            resolve(),
            commonjs(),
            typescript({
                tsconfig: "./tsconfig.json",
                include: ["src/**/*.ts"],
                compilerOptions: { types: [], declaration: false, declarationDir: undefined },
            }),
        ],
    },
    {
        input: "src/index.ts",
        output: [
            { file: "dist/index.d.ts", format: "es" },
            { file: "dist/index.d.mts", format: "es" },
        ],
        external: ["axios"],
        plugins: [dts({ tsconfig: "./tsconfig.json", compilerOptions: { types: [] } })],
    },
];

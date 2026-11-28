import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  target: "node20",
  external: ["next", "react", "react/jsx-runtime", "next/server"],
  esbuildOptions(options) {
    options.jsx = "automatic";
  },
});

import type { NextConfig } from "next";

const config: NextConfig = {
  // The local database ships its own WebAssembly files, so it must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@resvg/resvg-js", "harfbuzzjs"],
  // The papers are drawn with these files, which hosting would otherwise leave behind.
  outputFileTracingIncludes: {
    "/api/**": [
      "./node_modules/@expo-google-fonts/mukta/{400Regular,700Bold}/*.ttf",
      "./node_modules/harfbuzzjs/dist/harfbuzz.wasm",
    ],
  },
};

export default config;

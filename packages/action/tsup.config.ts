import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/main.ts' },
  format: ['esm'],
  outDir: 'dist',
  clean: true,
  splitting: false,
  platform: 'node',
  target: 'node20',
  noExternal: [/.*/],
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});

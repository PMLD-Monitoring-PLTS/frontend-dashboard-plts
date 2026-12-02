// Bundle renderer jadi satu file ESM; paket native (resvg) tetap dari node_modules, font dari renderer/fonts.
import { build } from 'esbuild'

await build({
  entryPoints: ['renderer/server.tsx'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  jsx: 'automatic',
  outfile: 'dist-renderer/server.mjs',
  external: ['@resvg/resvg-js'],
  // Dependensi CommonJS (react-dom/server) memanggil require() untuk modul bawaan Node
  banner: { js: "import { createRequire as __createRequire } from 'module'; const require = __createRequire(import.meta.url);" },
})

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..', '..');
const webRoot = path.join(root, 'apps', 'web');
const edgeRoot = path.join(root, 'apps', 'cf-edge');
const distDir = path.join(edgeRoot, 'dist');
const assetsDir = path.join(distDir, 'assets');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

// 1. Copy apps/web/public + apps/cf-edge/public
fs.cpSync(path.join(webRoot, 'public'), distDir, { recursive: true });
fs.cpSync(path.join(edgeRoot, 'public'), distDir, { recursive: true });

// 2. Compile Tailwind v4 CSS directly from apps/web/src/app/globals.css
const postcss = require(require.resolve('postcss', { paths: [webRoot] }));
const tailwindPostcss = require(require.resolve('@tailwindcss/postcss', { paths: [webRoot] }));
const globalsCss = fs.readFileSync(path.join(webRoot, 'src', 'app', 'globals.css'), 'utf8')
  .replace('var(--font-urbanist), var(--font-manrope)', "'Urbanist', 'Manrope'");

// Point Tailwind v4 source scan to apps/web/src and apps/cf-edge/src
const cssInput = `@source "../../web/src";\n@source "../src";\n${globalsCss}`;
const cssResult = await postcss([tailwindPostcss()]).process(cssInput, {
  from: path.join(webRoot, 'src', 'app', 'globals.css'),
});
const cssFile = 'app.css';
fs.writeFileSync(path.join(assetsDir, cssFile), cssResult.css, 'utf8');
console.log('Compiled Tailwind CSS:', (cssResult.css.length / 1024).toFixed(1), 'KB');

// 3. Bundle React 19 SPA with esbuild reusing exact apps/web components
const esbuildOut = path.join(assetsDir, 'app.js');
const shimPath = path.join(edgeRoot, 'src', 'next-link-shim.tsx').replace(/\\/g, '/');
const entryPath = path.join(edgeRoot, 'src', 'main.tsx').replace(/\\/g, '/');
const webSrc = path.join(webRoot, 'src').replace(/\\/g, '/');
const webModules = path.join(webRoot, 'node_modules').replace(/\\/g, '/');

// Generate tiny esbuild runner script so we can use custom alias plugin for @/ and next/link
const runnerScript = `
const esbuild = require('esbuild');
const path = require('path');

esbuild.build({
  entryPoints: [${JSON.stringify(entryPath)}],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020'],
  outfile: ${JSON.stringify(esbuildOut)},
  nodePaths: [${JSON.stringify(webModules)}],
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'alias-plugin',
      setup(build) {
        build.onResolve({ filter: /^next\\/link$/ }, () => ({ path: ${JSON.stringify(shimPath)} }));
        build.onResolve({ filter: /^@\\// }, (args) => {
          const base = path.join(${JSON.stringify(webSrc)}, args.path.slice(2));
          const fs = require('fs');
          for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
            if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
              return { path: base + ext };
            }
          }
          return { path: base };
        });
      },
    },
  ],
}).catch((e) => { console.error(e); process.exit(1); });
`;

const runnerPath = path.join(edgeRoot, '.esbuild-run.cjs');
fs.writeFileSync(runnerPath, runnerScript, 'utf8');
try {
  execSync(`npx --yes esbuild --version && node -e "const p=require.resolve('esbuild',{paths:[process.env.APPDATA+'/npm-cache','/']});console.log(p)"`, { stdio: 'ignore' });
} catch {}

// Use npx esbuild? Actually create a lightweight temp esbuild config or check root node_modules
try {
  require.resolve('esbuild', { paths: [root, webRoot, edgeRoot] });
  execSync(`node "${runnerPath}"`, { stdio: 'inherit', cwd: edgeRoot });
} catch {
  // Install esbuild temporarily only into npx cache via NODE_PATH? Easier: use esbuild binary directly via pnpm dlx or install devDep in apps/cf-edge
  console.log('Installing esbuild locally into apps/cf-edge/node_modules...');
  execSync('npm install --no-save --no-package-lock esbuild', { stdio: 'inherit', cwd: edgeRoot });
  execSync(`node "${runnerPath}"`, { stdio: 'inherit', cwd: edgeRoot });
} finally {
  fs.rmSync(runnerPath, { force: true });
}

// 4. Write cache-busted index.html
const hash = Date.now().toString(36);
const html = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#111513" />
    <meta name="color-scheme" content="dark" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <title>Detailing PWA — Онлайн-запись в детейлинг-центры</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Urbanist:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/assets/${cssFile}?v=${hash}" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/app.js?v=${hash}"></script>
  </body>
</html>
`;
fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
console.log('Built Cloudflare Pages dist successfully:', distDir);

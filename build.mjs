// Build: bundles React with esbuild and generates CSS with Tailwind. Output goes to dist/.
import * as esbuild from 'esbuild';
import { compile } from 'tailwindcss';
import { readFileSync, writeFileSync, readdirSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
cpSync('index.html', 'dist/index.html');

await esbuild.build({
  entryPoints: ['src/main.jsx'], bundle: true, minify: true, outfile: 'dist/app.js',
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning',
  nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
});

const candidates = new Set(readdirSync('src').filter((f) => /\.(jsx|js)$/.test(f))
  .flatMap((f) => readFileSync('src/' + f, 'utf8').split(/[\s"'`{}<>=;]+/)));
const css = await compile(readFileSync('src/styles.css', 'utf8'), {
  loadStylesheet: async () => {
    const file = require.resolve('tailwindcss/index.css');
    return { content: readFileSync(file, 'utf8'), base: path.dirname(file) };
  },
});
writeFileSync('dist/app.css', css.build([...candidates]));
console.log('Built dist/');

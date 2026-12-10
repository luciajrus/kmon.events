import { defineConfig } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Genera /sw.js (la web sin conexión) a partir de src/offline/sw.js con la lista de archivos de esta versión.
function offline() {
  const publicFiles = dir => readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? publicFiles(p) : ['/' + relative('public', p).split('\\').join('/')];
  });
  return {
    name: 'kmon-sin-conexion',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['/index.html', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => '/' + f), ...publicFiles('public')];
      const version = Date.now().toString(36);
      // La hoja de las tipografías de Google que enlaza index.html, para guardarla desde la primera visita.
      const html = bundle['index.html'] ? String(bundle['index.html'].source) : readFileSync('index.html', 'utf8');
      const font = (html.match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"']+/) || [''])[0].replace(/&amp;/g, '&');
      const code = readFileSync('src/offline/sw.js', 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)).replace('__FONT_CSS__', font);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code });
    },
  };
}

export default defineConfig({
  plugins: [offline()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

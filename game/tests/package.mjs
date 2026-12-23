// Run after vite build to ship the game as one offline HTML file.
import { readFileSync, writeFileSync } from 'node:fs';
const read = name => readFileSync('dist/' + name, 'utf8');
const inline = read('index.html')
  .replace(/<script type="module" crossorigin src="\/?([^"]+)"><\/script>/,
    (_, name) => '<script type="module">' + read(name).replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet" crossorigin href="\/?([^"]+)">/,
    (_, name) => '<style>' + read(name) + '</style>');
if (/src="\/?assets|href="\/?assets/.test(inline) || inline.length < 100000)
  throw Error('Expected an inline script and styles');
const notices = inline.match(/<template id="software-notices">([\s\S]*?)<\/template>/)?.[1] ?? '';
if (!notices.includes(readFileSync('LICENSE','utf8').trim()) || !notices.includes('three.js authors') || !notices.includes('Vite contributors') ||
    notices.split('THE SOFTWARE IS PROVIDED').length !== 4)
  throw Error('Missing bundled MIT notices in offline credits');
// Stage previews select a starting course in the same offline build.
const circuit = process.argv.includes('--harbour') ? 'harbour' : process.argv.includes('--coast') ? 'coast'
  : process.argv.includes('--redrock') ? 'redrock' : null;
const game = circuit ? inline.replace('<html ', `<html data-circuit="${circuit}" `) : inline;
if (circuit && game === inline) throw Error('Missing preview entry point');
writeFileSync('RollingStart.html', game);

// Builds the single-file web page from src/page.html and the same model the library exports.
import {readFileSync as r, writeFileSync as w} from 'node:fs';
const at = f => new URL(f, import.meta.url);
w(at('docs/index.html'), r(at('src/page.html'), 'utf8').replace('/*MODEL*/', () => r(at('src/index.js'), 'utf8').replace(/^export .*$/m, '')));

// Builds the single-file web page from js/page.html and the same model the library exports.
import {readFileSync as r, writeFileSync as w} from 'node:fs';
const at = f => new URL(f, import.meta.url);
w(at('docs/index.html'), r(at('js/page.html'), 'utf8').replace('/*MODEL*/', () => r(at('js/index.js'), 'utf8').replace(/^export .*$/m, '')));

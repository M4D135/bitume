import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const page = process.argv[2];
const html = readFileSync(page);
const brotli = brotliCompressSync(html, {
  params: {
    [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
    [constants.BROTLI_PARAM_QUALITY]: 11
  }
});
writeFileSync(page + '.br', brotli);
writeFileSync(page + '.gz', gzipSync(html, { level: 9 }));

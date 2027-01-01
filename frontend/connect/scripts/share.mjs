// dist 전체를 공유용 HTML 한 파일로 묶는다. 서버 없이 더블클릭으로 열린다.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import subsetFont from 'subset-font';

const OUT = 'dist/gongsaero-connect.html';
const replaceOnce = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error(`index.html에서 한 번만 나와야 합니다: ${from}`);
  return text.replace(from, () => to);
};

/** 현장명처럼 사용자가 입력하는 글자까지 나오도록 KS X 1001의 기호와 한글 2,350자를 담는다 */
const koreanText = () => {
  const decoder = new TextDecoder('euc-kr');
  const rows = [...Array(94).keys()].map(i => i + 0xa1).filter(b => b <= 0xac || (b >= 0xb0 && b <= 0xc8));
  const ksx = rows.flatMap(b => [...Array(94).keys()].map(c => decoder.decode(Uint8Array.of(b, c + 0xa1)))).join('');
  return ksx + String.fromCharCode(...[...Array(95).keys()].map(i => i + 32));
};

const fontCss = async source => {
  const pkg = dirname(createRequire(import.meta.url).resolve('pretendard/package.json'));
  const full = await readFile(join(pkg, 'dist/web/variable/woff2/PretendardVariable.woff2'));
  const small = await subsetFont(full, koreanText() + source, { targetFormat: 'woff2' });
  return `@font-face{font-family:Pretendard;font-weight:45 920;font-display:swap;src:url(data:font/woff2;base64,${small.toString('base64')}) format("woff2")}`;
};

const html = await readFile('dist/index.html', 'utf8');
const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">\n/g)];
const styles = await Promise.all(links.filter(m => !m[1].startsWith('http')).map(m => readFile(join('dist', m[1]), 'utf8')));
const data = await Promise.all((await readdir('dist/data')).map(async name =>
  [`data/${name}`, JSON.stringify(JSON.parse(await readFile(join('dist/data', name), 'utf8')))]));
const js = (await build({ entryPoints: ['dist/js/main.js'], bundle: true, minify: true, format: 'iife', charset: 'utf8', write: false }))
  .outputFiles[0].text;

const safe = text => text.replaceAll('<', '\\u003c');
const font = await fontCss(html + js + data.map(([, text]) => text).join(''));
const body = links.reduce((page, m) => replaceOnce(page, m[0], ''), html)
  .replace(/<meta name="claude:search"[^>]*>\n/, '');
const withStyle = replaceOnce(body, '</head>', `<style>${font}\n${styles.join('\n')}</style>\n</head>`);
const page = replaceOnce(withStyle, '<script type="module" src="js/main.js"></script>',
  `<noscript><p style="padding:20px">미리보기에서는 화면이 동작하지 않습니다. 파일을 내려받아 크롬, 엣지, 사파리로 열어 주세요.</p></noscript>\n`
  + data.map(([name, text]) => `<script type="application/json" id="${name}">${safe(text)}</script>`).join('\n')
  + `\n<script>${js.replaceAll('</script', '<\\/script')}</script>`);

await writeFile(OUT, page);
console.log(`${OUT} ${(Buffer.byteLength(page) / 1024 / 1024).toFixed(2)}MB`);

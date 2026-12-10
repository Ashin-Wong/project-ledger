/**
 * 把 src/ 下的模块按依赖顺序内联成一个单文件 HTML。
 * 输出 dist/index.html，可直接双击打开、也可单独发人（无需静态服务）。
 *
 * 用法：node tools/build-single-file.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// 依赖顺序：被依赖的在前
const MODULES = ['taxonomy.js', 'config.js', 'normalize.js', 'match.js', 'store.js', 'sample.js', 'app.js']

function flatten(file) {
  const code = readFileSync(join(root, 'src', file), 'utf8')
  return code
    .split('\n')
    .filter((line) => !/^\s*import\s.+from\s+['"].+['"];?\s*$/.test(line))
    .map((line) => line.replace(/^export\s+(const|let|function|class)\s/, '$1 '))
    .join('\n')
}

const banner = `/* 由 tools/build-single-file.mjs 生成，请勿直接编辑；改 src/ 后重新构建。 */`
const bundle = [banner, ...MODULES.map(flatten)].join('\n\n')

let html = readFileSync(join(root, 'index.html'), 'utf8')
html = html.replace(
  /<script type="module" src="\.\/src\/app\.js"><\/script>/,
  `<script>\n${bundle}\n</script>`
)
html = html.replace('<title>', '<title>[单文件] ')

mkdirSync(join(root, 'dist'), { recursive: true })
writeFileSync(join(root, 'dist', 'index.html'), html, 'utf8')
console.log('built dist/index.html')

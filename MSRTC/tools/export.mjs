// Create a portable, network-free preview from the same files used by Android.
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../app/src/main/assets/', import.meta.url))
const read = (name) => readFileSync(root + name, 'utf8')
const data = {}
for (const name of readdirSync(root + 'media')) {
  const fmt = name.split('.').pop()
  const type = fmt === 'woff2' ? 'font/woff2' : 'image/' + fmt
  data[name] = 'data:' + type + ';base64,' + readFileSync(root + 'media/' + name).toString('base64')
}
const js = []
const css = read('style.css').replace(/media\/([\w.-]+)/g, (_, file) => data[file])
const html = read('index.html')
  .replace(/<link[^>]+href="style.css"[^>]*>/, () => '<style>' + css + '</style>')
  .replace('media/emblem.png', data['emblem.png'])
  .replace(/<script defer src="([\w.-]+)"><\/script>/g, (_, file) => {
    const source = read(file).replaceAll('media/${file}', '${embeddedImages[file]}')
    js.push(source.replaceAll('</script>', '<\\/script>'))
    return ''
  })
  .replace(
    '</body>',
    () =>
      '<script>const embeddedImages=' +
      JSON.stringify(
        Object.fromEntries(
          Object.entries(data).filter(([name]) => name === 'bus.webp' || name === 'emblem.png')
        )
      ) +
      ';</script>\n' +
      js.map((s) => '<script>' + s + '</script>').join('\n') +
      '</body>'
  )
const out = resolve(process.argv[2] || 'build/MSRTC-preview.html')
mkdirSync(dirname(out), { recursive: true })
const notices = readdirSync(root + 'licenses').map((file) => read('licenses/' + file)).join('\n')
writeFileSync(out, html + '\n<!--\n' + notices.replaceAll('--', '—') + '\n-->')
console.log(out)

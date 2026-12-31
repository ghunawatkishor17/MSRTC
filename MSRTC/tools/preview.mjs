// Only the packaged assets and the Android demo build are served.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { watch } from 'node:fs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../app/src/main/assets/', import.meta.url))
const apk = new URL('../app/build/outputs/apk/debug/app-debug.apk', import.meta.url)
const mime = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  png: 'image/png',
  webp: 'image/webp',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
}
let revision = Date.now()
for (const dir of [root, root + 'media'])
  watch(dir, { persistent: false }, (_, file) => {
    if (file) revision = Date.now()
  })
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0].slice(1) || 'index.html'
  res.setHeader('cache-control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' })
    return res.end()
  }
  if (path === 'revision') return res.end(String(revision))
  if (path === 'reload.js') {
    res.setHeader('Content-Type', mime.js)
    return res.end(
      "setInterval(async()=>{try{const r=await fetch('/revision');if(r.ok&&Number(await r.text())>" +
        revision +
        ')location.reload()}catch{}},1100)'
    )
  }
  try {
    if (path === 'MSRTC-demo.apk') {
      const data = await readFile(apk)
      res.writeHead(200, {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': data.length,
        'Content-Disposition': 'attachment; filename="MSRTC-demo.apk"',
      })
      return res.end(data)
    }
    const type = mime[path.split('.').pop()]
    if (!/^(media\/)?[\w-]+\.[a-z0-9]+$/.test(path) || !type || !(await stat(root + path)).isFile())
      throw Error()
    let data = await readFile(root + path)
    if (path === 'index.html')
      data = data.toString().replace('</body>', '<script src="reload.js"></script></body>')
    res.setHeader('Content-Type', type)
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('File not found')
  }
})
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE')
    console.log('Port 3000 is already in use. Check the Ports panel for a running preview.')
  else throw e
})
const host = process.argv.includes('--cloud') ? '0.0.0.0' : '127.0.0.1'
server.listen(3000, host, () =>
  console.log(
    'MSRTC preview on http://localhost:3000 — use Simple Browser: Show to view it beside your code.'
  )
)

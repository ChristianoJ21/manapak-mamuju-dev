// Peladen statis kecil untuk mencoba hasil build seperti di hosting: alamat bersih, 404 asli, kompresi.
//   node skrip/sajikan.ts dist/publik [port]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.xml': 'application/xml',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.pdf': 'application/pdf',
}
const PLAIN = new Set(['.webp', '.jpg', '.woff2', '.mp4', '.pdf'])

export function serve(root: string, port = 0) {
  const packed = new Map<string, Buffer>()
  const server = createServer((req, res) => {
    let path = '/'
    try {
      path = normalize(decodeURIComponent(new URL(req.url!, 'http://situs').pathname))
    } catch {}
    const found = [path, `${path}.html`, join(path, 'index.html')].map((p) => join(root, p)).find((p) => p.startsWith(normalize(root)) && existsSync(p) && statSync(p).isFile())
    const file = found ?? join(root, '404.html')
    const kind = extname(file)
    const headers: Record<string, string> = { 'content-type': TYPES[kind] ?? 'application/octet-stream', 'cache-control': path.startsWith('/_next/static/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' }
    let body = readFileSync(file)
    if (!PLAIN.has(kind) && req.headers['accept-encoding']?.includes('gzip')) {
      if (!packed.has(file)) packed.set(file, gzipSync(body))
      body = packed.get(file)! as typeof body
      headers['content-encoding'] = 'gzip'
    }
    res.writeHead(found ? 200 : 404, { ...headers, 'content-length': body.length }).end(req.method === 'HEAD' ? undefined : body)
  })
  return new Promise<{ url: string; close: () => void }>((done) =>
    server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() })),
  )
}

if (process.argv[1]?.endsWith('sajikan.ts')) {
  const root = process.argv[2] ?? 'dist/publik'
  if (!existsSync(join(root, 'index.html'))) {
    console.error(`${root} belum ada. Jalankan npm run build lebih dahulu.`)
    process.exit(1)
  }
  const { url } = await serve(root, +(process.argv[3] ?? process.env.PORT ?? 4173))
  console.log(`${root} di ${url}`)
}

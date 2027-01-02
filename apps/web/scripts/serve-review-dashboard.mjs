import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const root = path.resolve(repo, 'docs/release/visual-review')
const host = '127.0.0.1'
const port = Number(process.env.REVIEW_PORT ?? 15182)
const types = new Map([['.html', 'text/html; charset=utf-8'], ['.json', 'application/json; charset=utf-8'], ['.png', 'image/png']])

createServer(async (request, response) => {
  try {
    const requested = decodeURIComponent(new URL(request.url ?? '/', 'http://' + host + ':' + port).pathname)
    const relative = requested === '/' ? 'index.html' : requested.replace(/^\/+/, '')
    const target = path.resolve(root, relative)
    if (!target.startsWith(root + path.sep) && target !== root) {
      response.writeHead(403).end('Forbidden')
      return
    }
    const info = await stat(target)
    if (!info.isFile()) {
      response.writeHead(404).end('Not found')
      return
    }
    response.writeHead(200, {
      'Content-Type': types.get(path.extname(target).toLowerCase()) ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    if (request.method === 'HEAD') response.end()
    else createReadStream(target).pipe(response)
  } catch {
    response.writeHead(404).end('Not found')
  }
}).listen(port, host, () => process.stdout.write('Visual review dashboard at http://' + host + ':' + port + '/\n'))

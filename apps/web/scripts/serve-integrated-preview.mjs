import http from 'node:http'
import path from 'node:path'
import { createReadStream, statSync } from 'node:fs'
import { createBrotliCompress, createGzip, constants as zlibConstants } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const appDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distributionDirectory = path.join(appDirectory, 'dist')
const apiTarget = process.env.PREVIEW_API_TARGET ? new URL(process.env.PREVIEW_API_TARGET) : null
const host = process.env.PREVIEW_HOST ?? '127.0.0.1'
const port = Number(process.env.PREVIEW_PORT ?? 5174)
const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'], ['.html', 'text/html; charset=utf-8'], ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'], ['.jpg', 'image/jpeg'], ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.png', 'image/png'], ['.svg', 'image/svg+xml'],
  ['.webmanifest', 'application/manifest+json'], ['.webp', 'image/webp'], ['.woff2', 'font/woff2'],
])

http.createServer((request, response) => {
  if (request.url?.startsWith('/api/')) {
    if (!apiTarget) {
      response.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      response.end('{"message":"The isolated API target is not configured for this frontend-only preview."}')
      return
    }
    const upstream = http.request(new URL(request.url, apiTarget), {
      method: request.method,
      headers: { ...request.headers, host: apiTarget.host },
    }, (result) => {
      response.writeHead(result.statusCode ?? 502, result.headers)
      result.pipe(response)
    })
    upstream.on('error', () => {
      if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'application/json' })
      response.end('{"message":"The isolated API is unavailable."}')
    })
    request.pipe(upstream)
    return
  }

  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
  const requested = path.resolve(distributionDirectory, `.${pathname}`)
  const target = requested.startsWith(`${distributionDirectory}${path.sep}`) ? requested : ''
  const routeShell = new Map([['/catalog', 'catalog.html'], ['/cart', 'cart.html'], ['/checkout', 'checkout.html']]).get(pathname)
  const fallback = pathname === '/' ? 'index.html' : routeShell ?? 'app-shell.html'
  const file = target && statSyncSafe(target) ? target : path.join(distributionDirectory, fallback)
  if (!file) {
    response.writeHead(404)
    response.end()
    return
  }
  const extension = path.extname(file)
  const fileStats = statSync(file)
  const cacheControl = pathname.startsWith('/assets/') || pathname.startsWith('/fonts/')
    ? 'public, max-age=31536000, immutable'
    : pathname.startsWith('/images/')
      ? 'public, max-age=86400'
      : 'no-cache'
  const baseHeaders = {
    'Content-Type': contentTypes.get(extension) ?? 'application/octet-stream',
    'Cache-Control': cacheControl,
  }
  const compressible = /\.(?:html|js|css|json|svg|webmanifest|txt)$/i.test(extension) && fileStats.size >= 1024
  const acceptEncoding = request.headers['accept-encoding'] ?? ''
  const canUseBrotli = supportsEncoding(acceptEncoding, 'br')
  const canUseGzip = supportsEncoding(acceptEncoding, 'gzip')

  if (compressible && (canUseBrotli || canUseGzip)) {
    const encoding = canUseBrotli ? 'br' : 'gzip'
    response.writeHead(200, { ...baseHeaders, 'Content-Encoding': encoding, Vary: 'Accept-Encoding' })
    const compressor = encoding === 'br'
      ? createBrotliCompress({ params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } })
      : createGzip({ level: 6 })
    createReadStream(file).pipe(compressor).pipe(response)
    return
  }

  response.writeHead(200, { ...baseHeaders, 'Content-Length': fileStats.size })
  createReadStream(file).pipe(response)
}).listen(port, host, () => console.log(`Integrated production preview: http://${host}:${port} -> ${apiTarget?.origin ?? 'frontend-only (API disabled)'}`))

function statSyncSafe(file) {
  try { return statSync(file).isFile() } catch { return false }
}

function supportsEncoding(header, expected) {
  return header.split(',').some((value) => {
    const [encoding, ...parameters] = value.trim().toLowerCase().split(';')
    if (encoding !== expected) return false
    const quality = parameters.find((parameter) => parameter.trim().startsWith('q='))
    return quality === undefined || Number(quality.trim().slice(2)) > 0
  })
}

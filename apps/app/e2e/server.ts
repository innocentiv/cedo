import { file } from 'bun'
import { join } from 'node:path'

/**
 * Serves the exported web app and proxies `/api` — the same shape as the Caddyfile in production,
 * so a routing mistake shows up here rather than only after a deploy. See docs/09-deployment.md.
 */

/**
 * The capture shim.
 *
 * `Bun.WebView`'s `console:` handler receives `console.*` calls and nothing else — an uncaught
 * exception, a rejected promise or a failed fetch never reach it on their own. Forwarding them is
 * what turns "fail on any console error" into a real guarantee.
 *
 * Injected into the served HTML rather than shipped in the app bundle: there is no
 * `addInitScript` hook, and injecting after navigation with `evaluate` would miss everything thrown
 * during the initial render — the errors most worth catching. See docs/adr/0017.
 *
 * It also counts the requests in flight, which is how the harness knows a page has settled
 * (`settledScript` in harness.ts).
 */
const CAPTURE_SHIM = `<script>
(function () {
  addEventListener('error', function (e) {
    console.error('[pageerror]', e.message || String(e.error));
  });
  function describe(value) {
    if (value === null || value === undefined) return String(value);
    if (value.message) return value.message;
    // A plain object stringifies to "[object Object]", which names nothing.
    try { return typeof value === 'object' ? JSON.stringify(value) : String(value); }
    catch (_) { return String(value); }
  }
  addEventListener('unhandledrejection', function (e) {
    console.error('[rejection]', describe(e.reason));
  });
  var fetchOriginal = window.fetch;
  window.__inFlight = 0;
  function landed() { window.__inFlight -= 1; }
  window.fetch = function () {
    window.__inFlight += 1;
    var answer = fetchOriginal.apply(this, arguments);
    answer.then(landed, landed);
    return answer.catch(function (err) {
      console.error('[network]', String(err && err.message ? err.message : err));
      throw err;
    });
  };
})();
</script>`

/**
 * The one address the harness serves on and calls. Bun's default is every address, reached as
 * `localhost`: it then takes a port another program holds on 127.0.0.1 alone, and once the site is
 * cut that program answers for it, with a 404 where a journey expects silence.
 */
export const LOOPBACK = '127.0.0.1'

export interface StaticServer {
  readonly url: string
  stop: () => void
  /**
   * The next API request whose path matches reaches the API — and its answer is lost on the way
   * back, a 502 in its place: what a weak signal does, and what an idempotency key is for.
   */
  loseNextAnswer: (path: RegExp) => void
  /**
   * The next API request whose path matches reaches the API, and its answer waits on the way back
   * until the function returned is called: one read slower than the others, on a slow server. That
   * function says whether an answer was held, and an answer still to come is held no more.
   */
  holdNextAnswer: (path: RegExp) => () => boolean
}

/**
 * One `index.html` for every route, mirroring the Caddyfile's `try_files {path} /index.html`. The
 * app is `output: "single"`; see docs/08-frontend.md for why it is not prerendered.
 */
async function resolveHtml(distDir: string, pathname: string): Promise<string | null> {
  const clean = pathname.replace(/\/$/u, '')
  for (const candidate of [clean === '' ? 'index.html' : `${clean.slice(1)}.html`, 'index.html']) {
    const handle = file(join(distDir, candidate))
    if (await handle.exists()) return candidate
  }
  return null
}

export function serveExport(distDir: string, apiUrl: string, port = 0): StaticServer {
  let losing: RegExp | null = null
  let holding: { readonly path: RegExp; readonly until: Promise<void> } | null = null
  const server = Bun.serve({
    port,
    hostname: LOOPBACK,
    idleTimeout: 30,
    async fetch(request) {
      const url = new URL(request.url)

      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        const target = new URL(url.pathname.replace(/^\/api/u, '') + url.search, apiUrl)
        const answer = await fetch(target, {
          method: request.method,
          headers: request.headers,
          body: request.body,
          // Streaming a request body to another origin requires this in Bun and Node alike.
          ...(request.body === null ? {} : { duplex: 'half' }),
        })
        if (losing?.test(url.pathname) === true) {
          losing = null
          await answer.arrayBuffer()
          return new Response('Bad gateway', { status: 502 })
        }
        if (holding?.path.test(url.pathname) === true) {
          const { until } = holding
          holding = null
          await until
        }
        return answer
      }

      // Decoded, as Caddy's file_server matches it: a chunk or asset name with an encodable
      // character would otherwise be found in production and missing here.
      const pathname = decodeURIComponent(url.pathname)
      const asset = file(join(distDir, pathname))
      if (pathname !== '/' && (await asset.exists())) return new Response(asset)
      // Missing build output is a 404, never the app shell — as in the Caddyfile. Answering it with
      // index.html is a 200 of HTML where a script or image was expected.
      if (pathname.startsWith('/_expo/static/') || pathname.startsWith('/assets/')) {
        return new Response('Not found', { status: 404 })
      }

      const html = await resolveHtml(distDir, url.pathname)
      if (html === null) return new Response('Not found', { status: 404 })

      const source = await file(join(distDir, html)).text()
      // Before everything else in <head>, so it is installed before the app bundle evaluates.
      const injected = source.includes('<head>')
        ? source.replace('<head>', `<head>${CAPTURE_SHIM}`)
        : `${CAPTURE_SHIM}${source}`
      return new Response(injected, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    },
  })

  return {
    url: server.url.href.replace(/\/$/u, ''),
    stop: () => server.stop(true),
    loseNextAnswer: (path) => {
      losing = path
    },
    holdNextAnswer: (path) => {
      const { promise, resolve } = Promise.withResolvers<void>()
      const hold = { path, until: promise }
      holding = hold
      return () => {
        // Still waiting for its request: none came, and none that comes later is held.
        const held = holding !== hold
        if (!held) holding = null
        resolve()
        return held
      }
    },
  }
}

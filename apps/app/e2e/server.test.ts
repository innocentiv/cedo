import { expect, test } from 'bun:test'
import { LOOPBACK, serveExport } from './server.ts'

/**
 * Regression: a site served on every address shared its port number with a program listening on
 * 127.0.0.1 alone. While it was up nobody noticed; once a journey cut its network, `localhost` fell
 * through to that program, whose 404 signed the page out where it should have said it could not
 * reach the server. Seen once in a dozen runs, on a machine with forty such programs.
 */
test('a site never shares its port with another program on this machine', () => {
  const other = Bun.serve({ port: 0, hostname: LOOPBACK, fetch: () => new Response('not us') })
  try {
    expect(() => serveExport('dist', 'http://api.test', other.port)).toThrow('in use')
  } finally {
    other.stop(true)
  }
})

import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** The Supabase address from .env.local, as an origin, or null if it isn't set. */
function databaseOrigin(url: string | undefined): string | null {
  if (!url) return null
  try {
    const { origin, protocol } = new URL(url)
    return protocol === 'https:' ? origin : null
  } catch {
    return null
  }
}

/**
 * Privacy, enforced by the browser: in the built site, the page may only load
 * its own files. No analytics, fonts, or anything else from other servers can
 * load. The one connection allowed out is to the site's own Supabase database,
 * for the answers and verses visitors choose to share; without it set, nothing
 * can be sent anywhere. (Links still open other sites when someone chooses to
 * follow them.) Added at build time only, because the dev server needs inline
 * scripts and a live-reload connection.
 */
function csp(database: string | null) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${database ?? "'none'"}`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

function contentSecurityPolicy(database: string | null): Plugin {
  return {
    name: 'just-look-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp(database)}" />`,
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), contentSecurityPolicy(databaseOrigin(env.VITE_SUPABASE_URL))],
  }
})

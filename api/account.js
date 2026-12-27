import { createSupabaseAccountService } from '../supabase-account.js'

const account = createSupabaseAccountService(process.env)
const setupMessage = 'Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Vercel Environment Variables, then redeploy.'

export default async function handler(req, res) {
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers })
    res.end(JSON.stringify(body))
  }

  const origin = req.headers.origin
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const protocol = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim()
  if (origin && origin !== `${protocol}://${host}`) return send(403, { error: 'Use the DataForge account page to manage your session.' })

  if (!account) return send(503, { error: setupMessage })
  if (req.method === 'GET') return account.status(req, send)
  if (req.method !== 'POST') return send(405, { error: 'Use GET or POST.' }, { Allow: 'GET, POST' })

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const { action, email, password } = body
  if (action === 'logout') return account.logout(req, send)
  if (action !== 'signup' && action !== 'login') return send(400, { error: 'Unknown account action.' })

  const address = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return send(400, { error: 'Enter a valid email address.' })
  }
  if (typeof password !== 'string' || !password.length || password.length > 128 || (action === 'signup' && password.length < 12)) {
    return send(400, { error: action === 'signup' ? 'Use a password with 12 to 128 characters.' : 'Enter your password.' })
  }
  return account.authenticate(req, send, action, address, password)
}

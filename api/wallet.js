import { client, missingKey } from './_supabase.js'

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/

/** Everything recorded about one address. */
export default async function handler(req, res) {
  if (missingKey(res)) return

  const addr = String(req.query.addr || '')
  if (!ADDR_RE.test(addr)) {
    res.status(200).json({ ok: false, error: 'addr must be a 0x address' })
    return
  }

  try {
    const wallet = await client().rpc('kub_wallet_detail', { p_addr: addr.toLowerCase() })
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
    res.status(200).json({ ok: true, wallet })
  } catch (e) {
    res.status(200).json({ ok: false, error: String(e.message || e) })
  }
}

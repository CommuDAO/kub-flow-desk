import { client, missingKey } from './_supabase.js'

const AMOUNT = 283970.588214

/**
 * Where the money of 25 December 2026 is now, and every onward transfer.
 *
 * The database follows it once a minute (`kub-trail` job). USDT burned on KUB
 * but not yet paid out on Ethereum shows up as `unpaid`: USDT locked at the
 * bridge minus USDT supply on KUB Chain.
 */
export default async function handler(req, res) {
  if (missingKey(res)) return
  try {
    const t = await client().rpc('kub_trail_now')
    if (t?.unpaid == null) throw new Error('no trail data yet')
    const state = t.paid ? 'arrived' : Number(t.unpaid) >= AMOUNT - 1 ? 'held' : 'left'
    res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=40')
    res.status(200).json({ ok: true, state, ...t, wallets: t.wallets || [], moves: t.moves || [] })
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=10')
    res.status(200).json({ ok: false, error: String(e.message || e) })
  }
}

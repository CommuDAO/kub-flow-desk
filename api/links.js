import { client, missingKey } from './_supabase.js'

const DAYS = [1, 7, 30]

/** How the wallets in the lists are connected on chain: shared Bitkub accounts, first KUB, direct transfers. */
export default async function handler(req, res) {
  if (missingKey(res)) return

  const asked = Number(req.query.days)
  const days = DAYS.includes(asked) ? asked : 7
  try {
    const j = (await client().rpc('kub_wallet_links', { p_days: days })) || {}
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900')
    res.status(200).json({
      ok: true,
      days,
      nodes: j.nodes || [],
      edges: j.edges || [],
      scanned: j.scanned ?? 0,
      people: j.people ?? 0,
    })
  } catch (e) {
    res.status(200).json({ ok: false, error: String(e.message || e), nodes: [], edges: [] })
  }
}

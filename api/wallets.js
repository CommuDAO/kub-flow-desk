import { client, missingKey, settleAll } from './_supabase.js'

const DAYS = [1, 7, 30]
const num = (v) => (v == null ? null : Number(v))

/** The wallet and DEX trader tables for one window, plus the swing-alert record. */
export default async function handler(req, res) {
  if (missingKey(res)) return

  const asked = Number(req.query.days)
  const days = DAYS.includes(asked) ? asked : 7
  const db = client()

  const { out, errors } = await settleAll({
    board: () => db.rpc('kub_wallet_board', { p_days: days, p_limit: 25 }),
    dex: () => db.rpc('kub_dex_traders', { p_days: days, p_limit: 20 }),
    coverage: () => db.rpc('kub_trace_coverage'),
    alerts: () =>
      db.get(
        'kub_swing_alert?select=ts,mode,dex_net_15m,px,range_pct,move_pct,hit,graded_at&order=ts.desc&limit=12'
      ),
    stats: () => db.rpc('kub_swing_stats'),
    base: () => db.rpc('kub_swing_base_rate'),
  })

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  res.status(200).json({
    ok: errors.length === 0,
    errors,
    generated_at: new Date().toISOString(),
    days,
    coverage: out.coverage,
    wallets: (out.board || []).map((r) => ({
      addr: r.address,
      tag: r.tag,
      service: r.service === true,
      kyc: r.kyc_level,
      in: num(r.in_kub),
      out: num(r.out_kub),
      buy: num(r.dex_buy),
      sell: num(r.dex_sell),
      moves: r.moves,
      last: r.last_ts,
      first: r.first_ts,
      activeDays: r.life_days,
      linked: r.linked,
      swings: r.swing_n,
      swingsBefore: r.swing_before_n,
    })),
    traders: (out.dex || []).map((r) => ({
      addr: r.trader,
      tag: r.tag,
      kyc: r.kyc_level,
      txs: r.txs,
      buy: num(r.buy_kub),
      sell: num(r.sell_kub),
      atomicPct: num(r.atomic_pct),
      bothWaysPct: num(r.both_ways_pct),
      venues: r.venues || [],
      last: r.last_ts,
    })),
    alerts: (out.alerts || []).map((r) => ({
      ts: r.ts,
      live: r.mode === 'live',
      net: num(r.dex_net_15m),
      px: num(r.px),
      range: num(r.range_pct),
      move: num(r.move_pct),
      hit: r.hit,
      graded: r.graded_at != null,
    })),
    alertStats: out.stats || {},
    baseRate: num(out.base),
  })
}

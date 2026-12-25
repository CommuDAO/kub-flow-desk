/**
 * Live status of the 283,970.59 USDT bridged on 25 December 2026.
 *
 * The KUB bridge locks USDT on Ethereum against the supply on KUB Chain. Tokens
 * burned on KUB but not yet paid out show up as locked minus supply, so that gap
 * tells whether this transfer is still held without needing an archive node.
 */
const ETH_RPC = 'https://ethereum-rpc.publicnode.com'
const KUB_RPC = 'https://rpc.bitkubchain.io'
const WALLET = '0xdb8ce621759ae96a57e2bfbdf74ecad9e56b9d57'
const BRIDGE = '0xd920d9e80875dc86dfc0c913635766e0967718cd'
const USDT_ETH = '0xdac17f958d2ee523a2206206994597c13d831ec7'
const USDT_KUB = '0x21cdc3706b8c7b1836df0e533dd884069521350b'
const AMOUNT = 283970.588214

const balanceOf = (a) => '0x70a08231' + a.slice(2).padStart(64, '0')

async function rpc(url, calls) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(calls.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }))),
    signal: AbortSignal.timeout(8000),
  })
  const out = await r.json()
  if (!Array.isArray(out)) throw new Error(out?.error?.message || 'bad RPC answer')
  return calls.map((_, id) => {
    const x = out.find((o) => o.id === id)
    if (!x?.result || x.result === '0x') throw new Error(x?.error?.message || 'empty RPC answer')
    return BigInt(x.result)
  })
}

export default async function handler(req, res) {
  try {
    const [[locked, inWallet, wei], [supply]] = await Promise.all([
      rpc(ETH_RPC, [
        ['eth_call', [{ to: USDT_ETH, data: balanceOf(BRIDGE) }, 'latest']],
        ['eth_call', [{ to: USDT_ETH, data: balanceOf(WALLET) }, 'latest']],
        ['eth_getBalance', [WALLET, 'latest']],
      ]),
      rpc(KUB_RPC, [['eth_call', [{ to: USDT_KUB, data: '0x18160ddd' }, 'latest']]]),
    ])
    const unpaid = Number(locked - supply) / 1e6
    const state =
      Number(inWallet) / 1e6 >= AMOUNT - 1 ? 'arrived' : unpaid >= AMOUNT - 1 ? 'held' : 'left'
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600')
    res.status(200).json({ ok: true, state, unpaid, eth: Number(wei) / 1e18, checked_at: new Date().toISOString() })
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=30')
    res.status(200).json({ ok: false, error: String(e.message || e) })
  }
}

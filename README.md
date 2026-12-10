# Clearpad

A Giwa Sepolia launchpad that shows the launch's real terms before anyone signs: supply, vesting,
fee split, who receives the fee, graduation threshold, and what happens to liquidity after
graduation. Built on the Ammora SDK (pinned `0.3.9`) on chain `91342`.

Everything on screen is read from the chain. Nothing is signed by a preview.

Live: https://ammora-clearpad.vercel.app

## What it adds to the stock launchpad

1. **Launch card** — `launch:get-config` + `launch:fee-sharing` composed into one plain-language
   panel: supply, vesting schedule, graduation thresholds and destination, fee table, per-recipient
   split of a 10,000-unit fee, and post-graduation LP allocation.
2. **Trade plan** — quote, minimum output after slippage, curve fee, and the exact approval the
   wallet will be asked for, before the signature.
3. **Fee claim page** — the connected wallet's claimable balance in the factory's FeeVault, keyed by
   fee asset, with a claim that only pays its own entitlement.

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # typecheck + production bundle
npm run check        # chain reads + no-wallet render check
npm run inspect      # every launch Config: enabled, blocked, fees, graduation
```

Reads need no wallet. Without a browser wallet the app stays fully usable and shows `Read-only`;
connected actions require MetaMask (or any EIP-1193 wallet) on chain 91342.

Optional: `VITE_RPC_URL=https://your-giwa-rpc` to avoid the public endpoint's rate limits.

## Design notes

- **Config #6 is blocked for new launches.** Ammora's own team-config example still points at
  template 6; its curve cannot reserve enough base tokens for graduation
  ([notice](https://docs.ammora.org/ai/launchpad-graduation-safety.md)). The app flags it and
  refuses it as a creation target. Use a graduation-qualified Config (this repo defaults to #10,
  which has a successful historical testnet graduation) or author a reconciled one.
- **`launch:team-config` does not set the 60/40 split.** It preserves the template's fee rates and
  only changes recipients (partner, liquidity partner, leftover). The creator/partner percentage is
  `creatorShareOfNonProtocolBps` on the Config itself. Config #10 is 8000 → of a 10,000 fee the
  protocol takes 2,000, the creator 6,400, the partner 1,600. A 60/40 team split needs
  `creatorShareOfNonProtocolBps = 6000` authored through `launch:fee-config` →
  `launch:config-json` (or `launch:author-config`), then created by the Config owner.
  Trading fee is 1.25% because Config #10 is the approved, graduation-qualified Config; the app
  only uses fees supported by the Config.
- **Graduation is two steps.** A final curve buy takes the status to `2` (ready), then a permissionless
  `migrate()` moves liquidity to the ARL pool. Clearpad shows both states and only enables the
  migration call when a fresh read says it is ready.

## Layout

```
src/lib/chain.ts     deployment, chain, public client, formatting
src/lib/data.ts      config list, launch card, curve state, quotes, claimables
src/lib/errors.ts    one plain-language line per failed write
src/lib/wallet.tsx   EIP-1193 connect, chain switch, exact approvals, receipts
src/components/      LaunchCard, TeamSplit, Create, Curve, Fees
scripts/             inspect-configs (registry audit), smoke (read checks), render (no-wallet check)
```

## Testnet walkthrough

1. Connect a wallet on chain 91342 (GIWA Sepolia).
2. Create a launch on Config #10.
3. Buy on the curve (preview the quote first, then sign).
4. Sell.
5. Graduate: the final buy sets status 2, then call `migrate()`.
6. Claim fees on the Fees tab.

## Verified end-to-end on GIWA Sepolia

Every write path was exercised with a fresh wallet on chain `91342`, using testnet funds only.

- Launch created on Config #10 and on Config #180.
- The Config #10 launch graduated: `migrate()` moved its liquidity to the ARL pool.
- ETH wrapped to WETH, then a buy and a sell on the live #180 curve.
- Creator fees accrued in the FeeVault and were claimed; claimable returned to zero.

| Step | Transaction |
| --- | --- |
| Create launch (Config #10) | [`0x8096…2eaf`](https://sepolia-explorer.giwa.io/tx/0x809667641d09bdfe3688d05bfe5127bc4a045d29b9663ab3884acfac05642eaf) |
| Migrate (graduation) | [`0xf37f…888f`](https://sepolia-explorer.giwa.io/tx/0xf37fd5fdbab5c8603484a4721bfd8d3deeb1e6d05b44f35b4dc84d44dc30888f) |
| Buy on #180 | [`0x1eea…0363`](https://sepolia-explorer.giwa.io/tx/0x1eea782add107a7aa7462f7932230a490c32fff480153996931b1499ec660363) |
| Sell on #180 | [`0x7324…91af`](https://sepolia-explorer.giwa.io/tx/0x7324909ca67efabc61c6ee8e13ea690a66ecb9d9969e7b1e900a534ec93e91af) |
| Claim fees | [`0x2552…406b`](https://sepolia-explorer.giwa.io/tx/0x2552b031461de0428692db9af285a95de0f1f2920168a712c8061730a9f1406b) |

The rest of the history (create, migrate, WETH deposit, approvals) is on the test wallet:
[`0x8682…1e9E`](https://sepolia-explorer.giwa.io/address/0x8682A94A136Fa52209f2B821184ddC4f226f1e9E).

## Deployed addresses (chain 91342)

- Launch factory: `0x35353a2Dab7426EcCAe6f5FB267702a542ab68fA`
- Config registry: `0x6d043014972b87406C4757a5f2d655A24e0b0aF9`
- FeeVault: `0x414Be4a093fDFd7292dCa95C4D6fdD3905Ee6800`
- WETH (quote token): `0x4200000000000000000000000000000000000006`


# Clearpad

A Giwa Sepolia launchpad that shows the launch's real terms before anyone signs: supply, vesting,
fee split, who receives the fee, graduation threshold, and what happens to liquidity after
graduation. Built on the Ammora SDK (pinned `0.3.9`) on chain `91342`.

Everything on screen is read from the chain. Nothing is signed by a preview.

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

## Three facts that change the plan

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
- **Graduation is two steps.** A final curve buy takes the status to `2` (ready), then a permissionless
  `migrate()` moves liquidity to the ARL pool. `clearPad` shows both states and only enables the
  migration call when a fresh read says it is ready.

## Layout

```
src/lib/chain.ts    deployment, chain, public client, formatting
src/lib/data.ts     config list, launch card, curve state, quotes, claimables
src/lib/wallet.tsx  EIP-1193 connect, chain switch, exact approvals, receipts
src/components/     LaunchCard, Create, Curve, Fees
scripts/            inspect-configs (registry audit), smoke (read checks), render (no-wallet check)
```

## Before submitting

- Real graduation of at least one launch, with the transaction hash kept.
- Partner address on the Config set to a wallet you control, otherwise the leaderboard and the fee
  claim page show someone else's activity.
- Site deployed (Netlify/Vercel), opened on a phone **without** a wallet extension.
- Post: video, site link, explorer links, `@AmmoraHQ`.

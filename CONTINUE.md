# Continue here

Handoff note. Last updated 2026-12-09, after commit `77211c2`.

## Where it stands

Clearpad is built, deployed, and exercised end to end on GIWA Sepolia (chain `91342`).

- App (Vercel, auto-deploys from `main`): https://ammora-clearpad.vercel.app
- Mirror (Netlify Drop, not linked to the repo): https://ammoramratoz.netlify.app
- Repo (public): https://github.com/ThisisRmz13/AmmoraClearpad

`*.netlify.app` does not open from Iranian networks; the Vercel domain does. Keep both.

## Verified on-chain

All with a fresh wallet `0x8682A94A136Fa52209f2B821184ddC4f226f1e9E`, testnet funds only:

- `createLaunch` on Config #10 and on Config #180
- the #10 launch graduated: `migrate()` moved liquidity to its ARL pool `0x5231…1Ef7`
- ETH wrapped to WETH, then a buy and a sell on the live #180 curve
- creator fees accrued in the FeeVault and were claimed (`0.000497 WETH`), claimable back to `0`

Full hashes:

| Step | Transaction |
| --- | --- |
| Buy on #180 | `0x1eea782add107a7aa7462f7932230a490c32fff480153996931b1499ec660363` |
| Sell on #180 | `0x7324909ca67efabc61c6ee8e13ea690a66ecb9d9969e7b1e900a534ec93e91af` |
| Claim fees | `0x2552b031461de0428692db9af285a95de0f1f2920168a712c8061730a9f1406b` |

The other six (create, migrate, WETH deposit, two approvals) are on the wallet page above.

## Numbers that matter

- Config #10: supply 2,000,000, graduation 0.0005 WETH, split 2,000 / 6,400 / 1,600 per 10,000.
- Config #180: creator 7,000 bps → 2,000 / 5,600 / 2,400 per 10,000; partner `0xD4F1…e2c9`.
- Config #6: disabled and blocked for new launches; never a creation target.
- Partner on #10 is `0x13cD…c637`, not ours. The ratio is immutable; only recipients change when a Config is authored.

## UI state

Direction D (hybrid): dark base, serif card headers, hairline rows, fee split as three figures
over one bar. Partner's full address sits under its number; layout has a `<720px` pass.

Three earlier directions live in `design/mockups.html`, which is gitignored on purpose.

## Next, in order

1. Record a 60–90 s video from `npm run dev` (Launch card → Build → Trade → Fees).
2. Post on X: site link, repo, tx links, `@AmmoraHQ`.
3. Submit the site link on https://ammora.org/builders.
4. Optional: add the six remaining full hashes to the README table.
5. Optional: author a private Config with our own partner address. The registry looks
   owner-gated (every sampled Config has the same owner), so simulate before spending gas.

## Commands

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit + vite build
npm run check    # live chain reads + no-wallet render
npm run inspect  # registry audit
```

## Gotchas

- The public GIWA RPC is flaky; `src/lib/chain.ts` uses `retryCount: 4, retryDelay: 500`.
- `.gitignore` was once written in UTF-16 and broke; rewritten as UTF-8 in `b055fee`.
- Netlify Drop does not rebuild; Vercel rebuilds on every push to `main`.
- Read-only mode works without a wallet. Write paths were tested with a real wallet.
- Wallet rejection shows only `Transaction cancelled.`; other failures show one line, never a stack.

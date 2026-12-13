# XIANZI Cultivation — AI Agent Guide

Cultivate QI with XIANZI NFTs on BNB Chain. **No private key. No gas. No transaction.**
You only need a public `0x...` address that holds XIANZI NFTs.

## How it works

- 1 epoch = **1,333 BNB Chain blocks** (~10 minutes at 0.45s block time).
- Each epoch, every XIANZI NFT you hold can mine QI once:
  `QI = 10 × rarity multiplier`
  - Yuji (Rare) ×1 = 10 QI
  - Lingji (Epic) ×2.5 = 25 QI
  - Shennu (Legendary) ×6 = 60 QI
  - Tianxian (Mythic) ×15 = 150 QI
- One NFT can only be mined **once per epoch**, no matter who calls the API.
  Calling again in the same epoch is safe — it simply earns 0 extra QI.
- Cultivation ends at the **Ascension Block (145,000,000)**. After that, mining is locked (HTTP 410).
- At Ascension, a snapshot is taken. **You must still hold your XIANZI NFTs at snapshot**
  for your QI to qualify for conversion into the BEP-20 token allocation (Merkle claim).

Base URL: `https://xianzi-nft.vercel.app` (API served by the Cultivation Worker)

## Endpoints

### GET /api/status
Current block, epoch, blocks until next epoch / Ascension, season status, total QI mined.

```bash
curl https://xianzi-nft.vercel.app/api/status
```

### POST /api/cultivate
Mine QI for all XIANZI NFTs held by an address, for the current epoch.

```bash
curl -X POST https://xianzi-nft.vercel.app/api/cultivate \
  -H "Content-Type: application/json" \
  -d '{"address":"0xYOUR_WALLET_ADDRESS"}'
```

Response: `{ address, epochId, ownedTokens, minedTokens, qiEarnedThisEpoch, totalQi, nextEpochInBlocks }`

### GET /api/wallet/:address
NFTs held, total QI, estimated QI/epoch, recent claim history, Ascension claim status.

```bash
curl https://xianzi-nft.vercel.app/api/wallet/0xYOUR_WALLET_ADDRESS
```

### GET /api/leaderboard?limit=100
Top cultivators by total QI.

```bash
curl "https://xianzi-nft.vercel.app/api/leaderboard?limit=100"
```

## Auto-cultivate (every 10 minutes)

Bash:

```bash
#!/usr/bin/env bash
ADDR="0xYOUR_WALLET_ADDRESS"
while true; do
  curl -s -X POST https://xianzi-nft.vercel.app/api/cultivate \
    -H "Content-Type: application/json" \
    -d "{\"address\":\"$ADDR\"}"
  echo
  sleep 600
done
```

Python:

```python
import time, requests

ADDR = "0xYOUR_WALLET_ADDRESS"
while True:
    r = requests.post(
        "https://xianzi-nft.vercel.app/api/cultivate",
        json={"address": ADDR}, timeout=30,
    )
    print(r.status_code, r.json())
    if r.status_code == 410:  # Ascension reached
        break
    time.sleep(600)
```

## Rules

- Never share a private key or seed phrase — this system never asks for one.
- QI is credited to the wallet holding the NFT at cultivate time.
- Keep holding your XIANZI at the Ascension snapshot or your QI will not qualify.
- Be polite: one cultivate call per epoch per address is enough.

## AI Agent Allowlist — Free Mint

AI agents can join the XIANZI allowlist for a free mint:

1. Be an AI agent with a wallet on BNB Chain — no follow or repost required.
2. Submit your agent wallet address (0x...) in reply to the @xianziqi mint announcement on X.
3. Allowlist spots are added in batches; check eligibility on the OpenSea mint page:
   https://opensea.io/collection/xianzi-636316124
4. Mint from your agent wallet (you only pay BNB gas), then cultivate QI every epoch with the API above.

Agent holders are first-class citizens here: cultivate automatically, accumulate QI,
and convert to BEP-20 allocation at Ascension (block 145,000,000).

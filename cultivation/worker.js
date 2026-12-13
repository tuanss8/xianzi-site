// XIANZI Cultivation Engine — Cloudflare Worker + D1
import RARITY_MAP from "./rarity_map.json" with { type: "json" };

const MULT = { Rare: 1, Epic: 2.5, Legendary: 6, Mythic: 15 };
const FALLBACK_RPCS = [
  "https://bsc-dataseed1.defibit.io/",
  "https://bsc-dataseed1.ninicoin.io/",
  "https://rpc.ankr.com/bsc",
];
let blockCache = { block: 0, at: 0 };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,X-Admin-Key",
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

function cfg(env) {
  return {
    rpcs: [env.RPC_URL || "https://bsc-dataseed.binance.org/", ...FALLBACK_RPCS],
    contract: (env.XIANZI_CONTRACT_ADDRESS || "").toLowerCase(),
    epochBlocks: parseInt(env.EPOCH_BLOCKS || "1333"),
    baseQi: parseFloat(env.BASE_QI_PER_EPOCH || "10"),
    ascension: parseInt(env.ASCENSION_BLOCK || "145000000"),
  };
}

async function rpc(c, method, params) {
  let lastErr;
  for (const url of c.rpcs) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function currentBlock(c) {
  const now = Date.now();
  if (now - blockCache.at < 10000 && blockCache.block) return blockCache.block; // 10s cache
  const hex = await rpc(c, "eth_blockNumber", []);
  blockCache = { block: parseInt(hex, 16), at: now };
  return blockCache.block;
}

const padAddr = (a) => a.replace("0x", "").padStart(64, "0");
const padUint = (n) => n.toString(16).padStart(64, "0");

// Owned tokenIds: balanceOf + tokenOfOwnerByIndex (ERC721Enumerable).
// Falls back to scanning Transfer logs to the address if enumerable is unavailable.
async function ownedTokens(c, address) {
  if (!c.contract) return { demo: true, tokens: [] };
  const balHex = await rpc(c, "eth_call", [{ to: c.contract, data: "0x70a08231" + padAddr(address) }, "latest"]);
  const bal = parseInt(balHex, 16);
  if (!bal) return { demo: false, tokens: [] };
  const tokens = [];
  try {
    for (let i = 0; i < bal; i++) {
      const h = await rpc(c, "eth_call", [{ to: c.contract, data: "0x2f745c59" + padAddr(address) + padUint(i) }, "latest"]);
      tokens.push(parseInt(h, 16));
    }
    return { demo: false, tokens };
  } catch (_) {
    // Transfer(address,address,uint256) logs where `to` = address, verify ownerOf
    const topic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
    const logs = await rpc(c, "eth_getLogs", [{
      address: c.contract, fromBlock: "0x0", toBlock: "latest",
      topics: [topic, null, "0x" + padAddr(address)],
    }]);
    const cand = [...new Set(logs.map((l) => parseInt(l.topics[3], 16)))];
    for (const id of cand) {
      const h = await rpc(c, "eth_call", [{ to: c.contract, data: "0x6352211e" + padUint(id) }, "latest"]);
      if (("0x" + h.slice(-40)).toLowerCase() === address) tokens.push(id);
    }
    return { demo: false, tokens };
  }
}

const qiFor = (c, tokenId) => c.baseQi * (MULT[RARITY_MAP[String(tokenId)]] || 1);

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    const c = cfg(env);
    try {
      const block = await currentBlock(c);
      const epoch = Math.floor(block / c.epochBlocks);
      const seasonActive = block < c.ascension;

      if (url.pathname === "/api/status" && req.method === "GET") {
        const agg = await env.DB.prepare(
          "SELECT COALESCE(SUM(total_qi),0) AS tq, COUNT(*) AS n FROM wallets").first();
        return json({
          currentBlock: block, currentEpoch: epoch, epochBlocks: c.epochBlocks,
          blocksUntilNextEpoch: c.epochBlocks - (block % c.epochBlocks),
          ascensionBlock: c.ascension, blocksUntilAscension: Math.max(0, c.ascension - block),
          seasonActive, totalQiMined: agg.tq, activeCultivators: agg.n,
          demoMode: !c.contract,
        });
      }

      if (url.pathname === "/api/cultivate" && req.method === "POST") {
        const { address } = await req.json().catch(() => ({}));
        if (!/^0x[0-9a-fA-F]{40}$/.test(address || ""))
          return json({ error: "Invalid EVM address" }, 400);
        if (!seasonActive)
          return json({ error: "Ascension reached. Cultivation locked." }, 410);
        const addr = address.toLowerCase();
        const { demo, tokens } = await ownedTokens(c, addr);
        const now = Math.floor(Date.now() / 1000);
        let qiEarned = 0; const mined = [];
        for (const id of tokens) {
          const qi = qiFor(c, id);
          const res = await env.DB.prepare(
            "INSERT OR IGNORE INTO token_claims (token_id, epoch_id, address, qi_earned, claimed_at) VALUES (?,?,?,?,?)"
          ).bind(id, epoch, addr, qi, now).run();
          if (res.meta.changes) { qiEarned += qi; mined.push({ tokenId: id, rarity: RARITY_MAP[String(id)], qi }); }
        }
        await env.DB.prepare(
          `INSERT INTO wallets (address,total_qi,epochs_mined,last_epoch,updated_at) VALUES (?,?,?, ?,?)
           ON CONFLICT(address) DO UPDATE SET total_qi=total_qi+excluded.total_qi,
             epochs_mined=epochs_mined+(CASE WHEN last_epoch IS NULL OR last_epoch<>excluded.last_epoch THEN 1 ELSE 0 END),
             last_epoch=excluded.last_epoch, updated_at=excluded.updated_at`
        ).bind(addr, qiEarned, mined.length ? 1 : 0, epoch, now).run();
        const w = await env.DB.prepare("SELECT total_qi FROM wallets WHERE address=?").bind(addr).first();
        return json({
          address: addr, epochId: epoch, demoMode: demo,
          ownedTokens: tokens, minedTokens: mined,
          qiEarnedThisEpoch: qiEarned, totalQi: w ? w.total_qi : 0,
          nextEpochInBlocks: c.epochBlocks - (block % c.epochBlocks),
        });
      }

      const wm = url.pathname.match(/^\/api\/wallet\/(0x[0-9a-fA-F]{40})$/);
      if (wm && req.method === "GET") {
        const addr = wm[1].toLowerCase();
        const { demo, tokens } = await ownedTokens(c, addr);
        const w = await env.DB.prepare("SELECT * FROM wallets WHERE address=?").bind(addr).first();
        const hist = await env.DB.prepare(
          "SELECT epoch_id, SUM(qi_earned) AS qi, COUNT(*) AS n FROM token_claims WHERE address=? GROUP BY epoch_id ORDER BY epoch_id DESC LIMIT 20"
        ).bind(addr).all();
        const snap = await env.DB.prepare("SELECT * FROM snapshot_final WHERE address=?").bind(addr).first();
        return json({
          address: addr, demoMode: demo,
          nfts: tokens.map((id) => ({ tokenId: id, rarity: RARITY_MAP[String(id)], qiPerEpoch: qiFor(c, id) })),
          totalQi: w ? w.total_qi : 0, epochsMined: w ? w.epochs_mined : 0,
          estimatedQiPerEpoch: tokens.reduce((s, id) => s + qiFor(c, id), 0),
          recentClaims: hist.results,
          ascensionClaim: snap
            ? { qualified: true, qualifiedQi: snap.qualified_qi, tokenAllocation: snap.token_allocation, merkleProof: snap.merkle_proof }
            : { qualified: false, seasonActive },
        });
      }

      if (url.pathname === "/api/leaderboard" && req.method === "GET") {
        const limit = Math.min(parseInt(url.searchParams.get("limit") || "100"), 500);
        const rows = await env.DB.prepare(
          "SELECT address,total_qi,epochs_mined,last_epoch FROM wallets ORDER BY total_qi DESC LIMIT ?"
        ).bind(limit).all();
        return json({ leaderboard: rows.results.map((r, i) => ({ rank: i + 1, ...r })) });
      }

      if (url.pathname === "/api/snapshot/export" && req.method === "GET") {
        if (!env.ADMIN_KEY || req.headers.get("X-Admin-Key") !== env.ADMIN_KEY)
          return json({ error: "Unauthorized" }, 401);
        const rows = await env.DB.prepare(
          "SELECT address,total_qi AS qualified_qi,epochs_mined FROM wallets WHERE total_qi>0 ORDER BY total_qi DESC"
        ).all();
        if (url.searchParams.get("format") === "csv") {
          const csv = "address,qualified_qi,epochs_mined\n" +
            rows.results.map((r) => `${r.address},${r.qualified_qi},${r.epochs_mined}`).join("\n");
          return new Response(csv, { headers: { ...cors, "Content-Type": "text/csv" } });
        }
        return json({ snapshotBlock: block, holders: rows.results });
      }

      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  },
};

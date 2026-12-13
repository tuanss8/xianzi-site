import { sql, cors, currentBlock, ownedTokens, qiFor, RARITY_MAP, EPOCH_BLOCKS, ASCENSION } from "./_lib.js";
export default async (req, res) => { cors(res); if (req.method==="OPTIONS") return res.end();
  if (req.method!=="POST") return res.status(405).json({error:"POST only"});
  const { address } = req.body || {};
  if (!/^0x[0-9a-fA-F]{40}$/.test(address||"")) return res.status(400).json({error:"Invalid EVM address"});
  const block = await currentBlock();
  if (block>=ASCENSION) return res.status(410).json({error:"Ascension reached. Cultivation locked."});
  const addr = address.toLowerCase(), epoch = Math.floor(block/EPOCH_BLOCKS);
  const tokens = await ownedTokens(addr);
  const now = Math.floor(Date.now()/1000);
  let qiEarned=0; const mined=[];
  for (const id of tokens) {
    const qi = qiFor(id);
    const r = await sql`INSERT INTO token_claims (token_id,epoch_id,address,qi_earned,claimed_at)
      VALUES (${id},${epoch},${addr},${qi},${now}) ON CONFLICT (token_id,epoch_id) DO NOTHING RETURNING token_id`;
    if (r.length) { qiEarned+=qi; mined.push({tokenId:id,rarity:RARITY_MAP[String(id)],qi}); }
  }
  await sql`INSERT INTO wallets (address,total_qi,epochs_mined,last_epoch,updated_at)
    VALUES (${addr},${qiEarned},${mined.length?1:0},${epoch},${now})
    ON CONFLICT (address) DO UPDATE SET total_qi=wallets.total_qi+EXCLUDED.total_qi,
      epochs_mined=wallets.epochs_mined+(CASE WHEN wallets.last_epoch IS NULL OR wallets.last_epoch<>EXCLUDED.last_epoch THEN 1 ELSE 0 END),
      last_epoch=EXCLUDED.last_epoch, updated_at=EXCLUDED.updated_at`;
  const [w] = await sql`SELECT total_qi FROM wallets WHERE address=${addr}`;
  res.json({ address:addr, epochId:epoch, ownedTokens:tokens, minedTokens:mined,
    qiEarnedThisEpoch:qiEarned, totalQi:Number(w.total_qi),
    nextEpochInBlocks: EPOCH_BLOCKS-(block%EPOCH_BLOCKS) });
};

import { sql, cors, ownedTokens, qiFor, RARITY_MAP } from "../_lib.js";
export default async (req, res) => { cors(res); if (req.method==="OPTIONS") return res.end();
  const addr = String(req.query.address||"").toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(addr)) return res.status(400).json({error:"Invalid address"});
  const tokens = await ownedTokens(addr);
  const [w] = await sql`SELECT * FROM wallets WHERE address=${addr}`;
  const hist = await sql`SELECT epoch_id, SUM(qi_earned) AS qi, COUNT(*)::int AS n FROM token_claims WHERE address=${addr} GROUP BY epoch_id ORDER BY epoch_id DESC LIMIT 20`;
  const [snap] = await sql`SELECT * FROM snapshot_final WHERE address=${addr}`;
  res.json({ address:addr,
    nfts: tokens.map(id=>({tokenId:id,rarity:RARITY_MAP[String(id)],qiPerEpoch:qiFor(id)})),
    totalQi: w?Number(w.total_qi):0, epochsMined: w?w.epochs_mined:0,
    estimatedQiPerEpoch: tokens.reduce((s,id)=>s+qiFor(id),0),
    recentClaims: hist,
    ascensionClaim: snap ? {qualified:true,qualifiedQi:Number(snap.qualified_qi),tokenAllocation:Number(snap.token_allocation),merkleProof:snap.merkle_proof} : {qualified:false} });
};

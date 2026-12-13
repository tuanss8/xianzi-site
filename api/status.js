import { sql, cors, currentBlock, EPOCH_BLOCKS, ASCENSION } from "./_lib.js";
export default async (req, res) => { cors(res); if (req.method==="OPTIONS") return res.end();
  const block = await currentBlock(), epoch = Math.floor(block/EPOCH_BLOCKS);
  const [agg] = await sql`SELECT COALESCE(SUM(total_qi),0) AS tq, COUNT(*)::int AS n FROM wallets`;
  res.json({ currentBlock:block, currentEpoch:epoch, epochBlocks:EPOCH_BLOCKS,
    blocksUntilNextEpoch: EPOCH_BLOCKS-(block%EPOCH_BLOCKS), ascensionBlock:ASCENSION,
    blocksUntilAscension: Math.max(0,ASCENSION-block), seasonActive: block<ASCENSION,
    totalQiMined:Number(agg.tq), activeCultivators:agg.n, demoMode:false });
};

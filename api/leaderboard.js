import { sql, cors } from "./_lib.js";
export default async (req, res) => { cors(res); if (req.method==="OPTIONS") return res.end();
  const limit = Math.min(parseInt(req.query.limit||"100"),500);
  const rows = await sql`SELECT address,total_qi,epochs_mined,last_epoch FROM wallets ORDER BY total_qi DESC LIMIT ${limit}`;
  res.json({ leaderboard: rows.map((r,i)=>({rank:i+1,...r,total_qi:Number(r.total_qi)})) });
};

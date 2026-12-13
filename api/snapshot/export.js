import { sql, cors, currentBlock } from "../_lib.js";
export default async (req, res) => { cors(res); if (req.method==="OPTIONS") return res.end();
  if (!process.env.ADMIN_KEY || req.headers["x-admin-key"]!==process.env.ADMIN_KEY)
    return res.status(401).json({error:"Unauthorized"});
  const rows = await sql`SELECT address,total_qi AS qualified_qi,epochs_mined FROM wallets WHERE total_qi>0 ORDER BY total_qi DESC`;
  if (req.query.format==="csv") { res.setHeader("Content-Type","text/csv");
    return res.send("address,qualified_qi,epochs_mined\n"+rows.map(r=>`${r.address},${r.qualified_qi},${r.epochs_mined}`).join("\n")); }
  res.json({ snapshotBlock: await currentBlock(), holders: rows });
};

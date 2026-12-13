import { neon } from "@neondatabase/serverless";
import { readFileSync } from "fs";

export const sql = neon(process.env.DATABASE_URL);
export const RARITY_MAP = JSON.parse(readFileSync(new URL("../rarity_map.json", import.meta.url)));
export const MULT = { Rare: 1, Epic: 2.5, Legendary: 6, Mythic: 15 };
export const CONTRACT = (process.env.XIANZI_CONTRACT_ADDRESS || "0xf07d3611ed5523dde920899b1d7f318b76d374bc").toLowerCase();
export const EPOCH_BLOCKS = 1333, BASE_QI = 10, ASCENSION = 145000000;
const RPCS = ["https://bsc-dataseed.binance.org/","https://bsc-dataseed1.defibit.io/","https://rpc.ankr.com/bsc"];
let cache = { block: 0, at: 0 };

export function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,X-Admin-Key");
}
async function rpc(method, params) {
  let err;
  for (const url of RPCS) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) { err = e; }
  }
  throw err;
}
export async function currentBlock() {
  if (Date.now() - cache.at < 10000 && cache.block) return cache.block;
  const block = parseInt(await rpc("eth_blockNumber", []), 16);
  cache = { block, at: Date.now() };
  return block;
}
const padAddr = a => a.replace("0x", "").padStart(64, "0");
const padUint = n => n.toString(16).padStart(64, "0");
export async function ownedTokens(address) {
  const bal = parseInt(await rpc("eth_call", [{ to: CONTRACT, data: "0x70a08231" + padAddr(address) }, "latest"]), 16);
  const tokens = [];
  for (let i = 0; i < bal; i++) {
    const h = await rpc("eth_call", [{ to: CONTRACT, data: "0x2f745c59" + padAddr(address) + padUint(i) }, "latest"]);
    tokens.push(parseInt(h, 16));
  }
  return tokens;
}
export const qiFor = id => BASE_QI * (MULT[RARITY_MAP[String(id)]] || 1);

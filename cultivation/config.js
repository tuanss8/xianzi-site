// XIANZI Cultivation Engine — central config
export const CONFIG = {
  CHAIN_ID: 56, // BNB Smart Chain
  RPC_URLS: [
    "https://bsc-dataseed.binance.org/",
    "https://bsc-dataseed1.defibit.io/",
    "https://bsc-dataseed1.ninicoin.io/",
    "https://rpc.ankr.com/bsc",
  ],
  // Empty = Pre-Launch / Demo mode. Fill with the ERC-721 contract to go fully live.
  XIANZI_CONTRACT_ADDRESS: "0xf07d3611ed5523dde920899b1d7f318b76d374bc",
  EPOCH_BLOCKS: 1333, // ~10 minutes at 0.45s block time
  BASE_QI_PER_EPOCH: 10,
  // Yuji=Rare, Lingji=Epic, Shennu=Legendary, Tianxian=Mythic
  RARITY_MULTIPLIER: { Rare: 1, Epic: 2.5, Legendary: 6, Mythic: 15 },
  ASCENSION_BLOCK: 102000000,
};

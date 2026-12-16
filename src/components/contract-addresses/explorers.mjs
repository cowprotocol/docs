export const explorerByChain = {
  "Ethereum": "https://etherscan.io",
  "Sepolia": "https://sepolia.etherscan.io",
  "Gnosis": "https://gnosisscan.io",
  "Base": "https://basescan.org",
  "Arbitrum One": "https://arbiscan.io",
  "Avalanche": "https://snowscan.xyz",
  "Polygon": "https://polygonscan.com",
  "BNB": "https://bscscan.com",
  "Linea": "https://lineascan.build",
  "Plasma": "https://plasmascan.to",
  "Optimism": "https://optimistic.etherscan.io",
  "Ink": "https://explorer.inkonchain.com",
  "Robinhood": "https://robin.etherscan.io",
};

export const defaultFragment = "#code";

/**
 * @param {keyof typeof explorerByChain} chain
 * @param {string} address
 * @param {{urlTrailing?: string}} [params]
 */
export function explorerUrl(chain, address, params) {
  const urlTrailing = params?.urlTrailing ?? "";
  if (!Object.hasOwn(explorerByChain, chain)) {
    throw new Error(`Explorer URL for chain ${chain} is not known`);
  }
  return `${explorerByChain[chain]}/address/${address}/${urlTrailing}`;
}

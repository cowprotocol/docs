// Verified sources are linked from the generated Networks and deployments page.
export const verifiedOn = 'November 18, 2026'
export const robinhoodVerifiedOn = 'December 10, 2026'

export const production = {
  id: 'prod',
  label: 'Production',
  apiOrigin: 'https://api.cow.fi',
  explorerOrigin: 'https://explorer.cow.fi',
  settlementAddressMap: 'COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS',
  vaultRelayerAddressMap: 'COW_PROTOCOL_VAULT_RELAYER_ADDRESS',
}

export const staging = {
  id: 'staging',
  label: 'Staging',
  apiOrigin: 'https://barn.api.cow.fi',
  explorerOrigin: 'https://staging.explorer.cow.fi',
  settlementAddressMap: 'COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS_STAGING',
  vaultRelayerAddressMap: 'COW_PROTOCOL_VAULT_RELAYER_ADDRESS_STAGING',
}

export const environments = [production, staging]

export const sepolia = {
  name: 'Sepolia testnet',
  chainId: 11155111,
  apiPath: '/sepolia',
  explorerPath: '/sepolia',
  deployments: {
    prod: {
      settlement: '0x9008D19f58AAbD9eD0D60971565AA8510560ab41',
      composableCoW: '0xfdaFc9d1902f4e0b84f65F49f244b32b31013b74',
      vaultRelayer: '0xC92E8bdf79f0507f65a392b0ab4667716BFE0110',
    },
    staging: {
      settlement: '0xf553d092b50bdcbddeD1A99aF2cA29FBE5E2CB13',
      vaultRelayer: '0xC7242d167563352E2BCA4d71C043fbe542DB8FB2',
    },
  },
}

export const evmOrderBooks = [
  { name: 'Ethereum', chainId: 1, apiPath: '/mainnet', explorerPath: '/' },
  { name: 'Gnosis Chain', chainId: 100, apiPath: '/xdai', explorerPath: '/gc' },
  { name: 'Arbitrum One', chainId: 42161, apiPath: '/arbitrum_one', explorerPath: '/arb1' },
  { name: 'Base', chainId: 8453, apiPath: '/base', explorerPath: '/base' },
  { name: 'Avalanche', chainId: 43114, apiPath: '/avalanche', explorerPath: '/avax' },
  { name: 'Polygon', chainId: 137, apiPath: '/polygon', explorerPath: '/pol' },
  { name: 'BNB Chain', chainId: 56, apiPath: '/bnb', explorerPath: '/bnb' },
  { name: 'Plasma', chainId: 9745, apiPath: '/plasma', explorerPath: '/plasma' },
  { name: 'Ink', chainId: 57073, apiPath: '/ink', explorerPath: '/ink' },
  { name: 'Robinhood Chain', chainId: 4663, apiPath: '/robinhood', explorerPath: '/robinhood' },
  sepolia,
]

export const linea = { name: 'Linea', chainId: 59144, apiPath: '/linea', status: 'removed' }

export const solana = {
  chainId: 1000000001,
  path: '/solana',
  settlementPrograms: {
    prod: 'Moook87DzJ25dELx3LXJ3dnu5a4ERVFwKo1PWWF4p7Y',
    staging: 'EzHqcdJssenE2R8xogJ8wpL66PRQet9M6ubpsX4QxpPb',
  },
}

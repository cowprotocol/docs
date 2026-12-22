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

export const stagingContracts = {
  settlement: '0xf553d092b50bdcbddeD1A99aF2cA29FBE5E2CB13',
  vaultRelayer: '0xC7242d167563352E2BCA4d71C043fbe542DB8FB2',
  authenticator: '0x02073540567FA1EABcBf74C2F7E6F9029ca7d800',
  ethFlow: '0xb37aDD6AC288BD3825a901Cba6ec65A89f31B8CC',
  hooksTrampoline: '0xd496F9fCfba14d7bd1E45E4840d38aD85ded14dD',
}

export const stagingEulerWrappers = [
  ['Open position', '0x891cf92cf082CD159aCAF6A62Ab010495B5Ab4aE', '0x030dbe842A7d9d8E2686d8f0A82cBb68a9B6CeF3'],
  ['Close position', '0x212EbC94997746285924b4e516e9936664B96275', '0x2b72C3E789A0213b88677eCf555125E3dCe1f310'],
  ['Swap collateral', '0x4f501061d2288f52dF5693f9A1a25e04c77B4163', '0x58Dfb05F17575Ec325023D231e4Ad10475eC927D'],
]

export const stagingFlashLoans = [
  ['FlashLoanRouter', '0x78FEb0D033FEE26a944cCf031C2489D2a9d25f69'],
  ['AaveBorrower', '0x5090AD0936d3CC85658172dcBd170c920A28bCd1'],
  ['ERC3156Borrower', '0x05CA1638c3ba0416E0DB2C70286c3dcdfa692836'],
]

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
      settlement: stagingContracts.settlement,
      vaultRelayer: stagingContracts.vaultRelayer,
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
  path: '/solana',
  settlementPrograms: {
    prod: 'Moook87DzJ25dELx3LXJ3dnu5a4ERVFwKo1PWWF4p7Y',
    staging: 'EzHqcdJssenE2R8xogJ8wpL66PRQet9M6ubpsX4QxpPb',
  },
}

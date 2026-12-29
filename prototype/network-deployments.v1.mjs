// Verified sources are linked from the generated Networks and deployments page.
export const verifiedOn = 'November 18, 2026'
export const robinhoodVerifiedOn = 'December 10, 2026'
export const robinhoodStagingRouterCheckBlock = 149127234

export const production = {
  id: 'prod',
  label: 'Production',
  apiOrigin: 'https://api.cow.fi',
  explorerOrigin: 'https://explorer.cow.fi',
  settlementAddressMap: 'COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS',
  vaultRelayerAddressMap: 'COW_PROTOCOL_VAULT_RELAYER_ADDRESS',
  robinhoodRouterDeployment: 'https://robinhoodchain.blockscout.com/tx/0xfcc52fb363d64f7f5c8679cd5be7955e24c778bd7b6c15b490ba93ba87a3e1ff',
}

export const staging = {
  id: 'staging',
  label: 'Staging',
  apiOrigin: 'https://barn.api.cow.fi',
  explorerOrigin: 'https://staging.explorer.cow.fi',
  settlementAddressMap: 'COW_PROTOCOL_SETTLEMENT_CONTRACT_ADDRESS_STAGING',
  vaultRelayerAddressMap: 'COW_PROTOCOL_VAULT_RELAYER_ADDRESS_STAGING',
  robinhoodRouterDeployment: 'https://robinhoodchain.blockscout.com/tx/0x0557d9afcb8c7e056b603c5117d4b92bd63b5418b5f8bd6c6bcba68e12c64c44',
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

export const evmContracts = [
  { name: 'GPv2Settlement', prod: '0x9008D19f58AAbD9eD0D60971565AA8510560ab41', staging: '0xf553d092b50bdcbddeD1A99aF2cA29FBE5E2CB13' },
  { name: 'GPv2AllowListAuthentication (proxy)', prod: '0x2c4c28DDBdAc9C5E7055b4C863b72eA0149D8aFE', staging: '0x02073540567FA1EABcBf74C2F7E6F9029ca7d800' },
  { name: 'GPv2VaultRelayer', prod: '0xC92E8bdf79f0507f65a392b0ab4667716BFE0110', staging: '0xC7242d167563352E2BCA4d71C043fbe542DB8FB2' },
  { name: 'EthFlow', prod: '0xbA3cB449bD2B4ADddBc894D8697F5170800EAdeC', staging: '0xb37aDD6AC288BD3825a901Cba6ec65A89f31B8CC' },
  { name: 'HooksTrampoline', prod: '0x60Bf78233f48eC42eE3F101b9a05eC7878728006', staging: '0xd496F9fCfba14d7bd1E45E4840d38aD85ded14dD' },
]

export const eulerWrappers = [
  { name: 'Open position (Ethereum)', prod: '0x59684A689D4a1CAc0f0632F54ec8cDd42612D728', staging: '0x891cf92cf082CD159aCAF6A62Ab010495B5Ab4aE' },
  { name: 'Close position (Ethereum)', prod: '0xa18c87849eF90190117FF1E1e8b4acE6Dac7A54b', staging: '0x212EbC94997746285924b4e516e9936664B96275' },
  { name: 'Swap collateral (Ethereum)', prod: '0x175FBD01874e92C9b081F493371fEFE009760a42', staging: '0x4f501061d2288f52dF5693f9A1a25e04c77B4163' },
  { name: 'Open position (Base)', staging: '0x030dbe842A7d9d8E2686d8f0A82cBb68a9B6CeF3' },
  { name: 'Close position (Base)', staging: '0x2b72C3E789A0213b88677eCf555125E3dCe1f310' },
  { name: 'Swap collateral (Base)', staging: '0x58Dfb05F17575Ec325023D231e4Ad10475eC927D' },
]

export const flashLoans = [
  { name: 'FlashLoanRouter', prod: '0x9da8B48441583a2b93e2eF8213aAD0EC0b392C69', staging: '0x78FEb0D033FEE26a944cCf031C2489D2a9d25f69' },
  { name: 'AaveBorrower', prod: '0x7d9C4DeE56933151Bc5C909cfe09DEf0d315CB4A', staging: '0x5090AD0936d3CC85658172dcBd170c920A28bCd1' },
  { name: 'ERC3156Borrower', prod: '0x47d71b4B3336AB2729436186C216955F3C27cD04', staging: '0x05CA1638c3ba0416E0DB2C70286c3dcdfa692836' },
]

export const linea = { name: 'Linea', chainId: 59144, apiPath: '/linea', status: 'removed' }

export const solana = {
  path: '/solana',
  settlementPrograms: {
    prod: 'Moook87DzJ25dELx3LXJ3dnu5a4ERVFwKo1PWWF4p7Y',
    staging: 'EzHqcdJssenE2R8xogJ8wpL66PRQet9M6ubpsX4QxpPb',
  },
}

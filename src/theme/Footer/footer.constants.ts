import CowProtocolLogo from '@site/static/img/cowfi/logo-cowprotocol.svg'
import CowSwapLogo from '@site/static/img/cowfi/logo-cowswap.svg'
import DiscordIcon from '@site/static/img/cowfi/icon-social-discord.svg'
import ForumIcon from '@site/static/img/cowfi/icon-social-forum.svg'
import GitHubIcon from '@site/static/img/cowfi/icon-social-github.svg'
import SnapshotIcon from '@site/static/img/cowfi/icon-social-snapshot.svg'
import XIcon from '@site/static/img/cowfi/icon-social-x.svg'

export const FOOTER_DESCRIPTION =
  'CoW DAO is an open collective of developers, market makers, and community contributors on a mission to protect users from the dangers of DeFi.'

export const SOCIAL_LINKS = [
  { label: 'X', href: 'https://x.com/CoWSwap', Icon: XIcon },
  { label: 'Discord', href: 'https://discord.com/invite/cowprotocol', Icon: DiscordIcon },
  { label: 'GitHub', href: 'https://github.com/cowprotocol', Icon: GitHubIcon },
  { label: 'Forum', href: 'https://forum.cow.fi/', Icon: ForumIcon },
  { label: 'Snapshot', href: 'https://snapshot.org/#/cow.eth', Icon: SnapshotIcon },
] as const

export const PRODUCT_LOGO_LINKS = [
  { label: 'CoW Swap', href: 'https://swap.cow.fi/', Logo: CowSwapLogo },
  { label: 'CoW Protocol', href: 'https://cow.fi/cow-protocol', Logo: CowProtocolLogo },
] as const

export const FOOTER_NAV_COLUMNS = [
  [
    {
      title: 'About',
      links: [
        { label: 'Governance', href: '/governance' },
        { label: 'Revenue', href: 'https://tokenterminal.com/explorer/projects/cow-protocol/metrics/revenue' },
        { label: 'Grants', href: 'https://grants.cow.fi/' },
        { label: 'Careers', href: 'https://cow.fi/careers' },
        {
          label: 'Brand Kit',
          href: 'https://cownation.notion.site/CoW-DAO-Brand-Kit-dad6212f182f49d38683e8410bfb37d2',
        },
        { label: 'Legal', href: 'https://cow.fi/legal' },
        { label: 'Bug Bounty', href: 'https://immunefi.com/bug-bounty/cowprotocol/information/' },
        { label: 'Affiliate Program', href: 'https://cow.fi/affiliate-program' },
      ],
    },
  ],
  [
    {
      title: 'Products',
      links: [
        { label: 'CoW Swap', href: 'https://cow.fi/cow-swap' },
        { label: 'CoW Protocol', href: 'https://cow.fi/cow-protocol' },
        { label: 'CoW Explorer', href: 'https://explorer.cow.fi' },
        { label: 'CoW Widget', href: 'https://cow.fi/widget' },
      ],
    },
  ],
  [
    {
      title: 'Help',
      links: [
        { label: 'Docs', href: '/' },
        { label: 'Knowledge Base', href: 'https://cow.fi/learn' },
        { label: 'Resources', href: 'https://cow.fi/resources' },
        { label: 'Report Scams', href: 'https://cow.fi/report-scam' },
      ],
    },
    {
      title: 'Misc.',
      links: [
        { label: 'For DAOs', href: 'https://cow.fi/daos' },
        { label: 'Token Charts', href: 'https://cow.fi/tokens' },
      ],
    },
  ],
] as const

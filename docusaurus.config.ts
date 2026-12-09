import { githubTheme, nightOwlTheme } from './src/prism-themes'
import type { Config } from '@docusaurus/types'
import type * as Preset from '@docusaurus/preset-classic'

import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'

// Palette. The CoW brand palette (src/css/theme-brand.css, on top of theme.css) is the
// default. `yarn build:neutral` sets DOCS_PALETTE=neutral, which leaves it out and
// builds the neutral alternative into build-neutral/.
const brandPalette = process.env.DOCS_PALETTE !== 'neutral'

const baseUrl = '/'
const withBaseUrl = (assetPath: string) => `${baseUrl}${assetPath.replace(/^\/+/, '')}`

const config: Config = {
  title: 'CoW Protocol Documentation',
  tagline: 'Intent-based trading with batch auctions',
  headTags: [
    {
      tagName: 'link',
      attributes: {
        rel: 'icon',
        type: 'image/png',
        href: withBaseUrl('img/favicon-light-mode.png'),
      },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'icon',
        type: 'image/png',
        href: withBaseUrl('img/favicon-dark-mode.png'),
        media: '(prefers-color-scheme: dark)',
      },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: withBaseUrl('img/apple-touch-icon.png'),
      },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'mask-icon',
        href: withBaseUrl('img/safari-pinned-tab.svg'),
        color: '#23191A',
      },
    },
  ],

  // Set the production url of your site here
  url: 'https://docs.cow.fi',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl,

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'cowprotocol', // Usually your GitHub org/user name.
  projectName: 'docs', // Usually your repo name.

  customFields: {
    buildYear: new Date().getFullYear(),
  },

  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'throw',
  onBrokenAnchors: 'throw',

  trailingSlash: false,

  // Even if you don't use internalization, you can use this field to set useful
  // metadata like html lang. For example, if your site is Chinese, you may want
  // to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  markdown: {
    format: 'detect',
    mermaid: true,
  },
  themes: ['@docusaurus/theme-mermaid', '@docusaurus/theme-live-codeblock', 'docusaurus-json-schema-plugin'],

  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/',
          sidebarPath: require.resolve('./sidebars.js'),
          sidebarItemsGenerator: async (args: any) => {
            const items = await args.defaultSidebarItemsGenerator(args)

            const hasMevblockerDocs = (item: any): boolean => {
              if (item.type === 'doc') {
                return item.id.startsWith('mevblocker/')
              }
              if (item.type === 'category') {
                const linkIsMevblocker =
                  item.link?.type === 'doc' &&
                  typeof item.link.id === 'string' &&
                  item.link.id.startsWith('mevblocker/')
                return linkIsMevblocker || item.items.some(hasMevblockerDocs)
              }
              return false
            }

            return items.filter((item) => !hasMevblockerDocs(item))
          },
          remarkPlugins: [
            remarkMath,
            [require('@docusaurus/remark-plugin-npm2yarn'), { sync: true, converters: ['yarn', 'pnpm'] }],
          ],
          rehypePlugins: [rehypeKatex, require('./src/rehype-tables.cjs')],
        },
        theme: {
          // Load the shared theme before its optional brand palette.
          customCss: [
            require.resolve('./src/css/custom.css'),
            require.resolve('./src/css/theme.css'),
            ...(brandPalette ? [require.resolve('./src/css/theme-brand.css')] : []),
          ],
        },
      } satisfies Preset.Options,
    ],
  ],

  clientModules: [require.resolve('./src/clientModules/fonts.ts')],

  plugins: [
    require.resolve('./prototype/document-exports.cjs'),
    [require.resolve('./prototype/local-search.cjs'), {providerOrigin: process.env.DOCS_SEARCH_ORIGIN}],
    [
      '@docusaurus/plugin-ideal-image',
      {
        disableInDev: false,
        lazyLoad: true,
      },
    ],
    [
      'docusaurus-plugin-llms',
      {
        generateLLMsTxt: false,
        generateLLMsFullTxt: true,
        excludeImports: true,
        removeDuplicateHeadings: true,
        ignoreFiles: ['mevblocker/**'],
        pathTransformation: {
          ignorePaths: ['docs'],
        },
      },
    ],
  ],

  stylesheets: [
    {
      href: 'https://cdn.jsdelivr.net/npm/katex@0.13.24/dist/katex.min.css',
      type: 'text/css',
      integrity: 'sha384-odtC+0UGzzFL/6PNoE8rX/SPcQDXBJ+uRepguP4QkPCm2LBxH3FA3y+fKSiJ+AmM',
      crossorigin: 'anonymous',
    },
  ],

  themeConfig: {
    metadata: [
      {
        name: 'description',
        content: 'Documentation for CoW Protocol and other CoW DAO products.',
      },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'og:type', content: 'website' },
      { name: 'og:image', content: 'img/og-meta-cowprotocol.png' },
      { name: 'og:title', content: 'Documentation - CoW DAO' },
      {
        name: 'og:description',
        content: 'Documentation for CoW Protocol and other CoW DAO products.',
      },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:site', content: '@CoWSwap' },
      { name: 'twitter:title', content: 'Documentation - CoW DAO' },
      { name: 'twitter:image', content: 'https://docs.cow.fi/img/og-meta-cowprotocol.png' },
    ],
    // Replace with your project's social card
    image: 'img/og-meta-cowprotocol.png',
    navbar: {
      title: 'Docs',
      logo: {
        alt: 'Documentation - CoW DAO',
        src: 'img/cow-logo.svg',
        srcDark: 'img/cow-logo-dark.svg',
        href: '/',
        target: '_self',
        width: 128,
        height: 24,
      },
      // One navbar tab per audience. Each tab has its own sidebar (see sidebars.ts).
      items: [
        { type: 'docSidebar', sidebarId: 'protocol', label: 'Protocol', position: 'left' },
        { type: 'docSidebar', sidebarId: 'build', label: 'Build', position: 'left' },
        { type: 'docSidebar', sidebarId: 'solvers', label: 'Solvers', position: 'left' },
        { type: 'docSidebar', sidebarId: 'reference', label: 'Reference', position: 'left' },
        { type: 'docSidebar', sidebarId: 'governance', label: 'Governance', position: 'left' },
        { href: 'https://github.com/cowprotocol', label: 'GitHub', position: 'right' },
        { href: 'https://swap.cow.fi', label: 'Trade on CoW Swap', position: 'right', className: 'cow-nav-cta' },
      ],
    },
    footer: {
      style: 'light',
      links: [
        {
          title: 'Docs',
          items: [
            { label: 'Protocol', to: '/cow-protocol' },
            { label: 'Build', to: '/build' },
            { label: 'Solvers', to: '/solvers' },
            { label: 'Reference', to: '/reference' },
            { label: 'Governance', to: '/governance' },
          ],
        },
        {
          title: 'Developers',
          items: [
            { label: 'GitHub', href: 'https://github.com/cowprotocol' },
            { label: 'Order Book Swagger', href: 'https://api.cow.fi/docs/' },
            { label: 'Build with AI', to: '/llms' },
          ],
        },
        {
          title: 'Community',
          items: [
            {
              label: 'Forum',
              href: 'https://forum.cow.fi',
            },
            {
              label: 'Discord',
              href: 'https://discord.com/invite/cowprotocol',
            },
            {
              label: 'Twitter',
              href: 'https://twitter.com/CoWSwap',
            },
          ],
        },
        {
          title: 'More',
          items: [
            {
              label: 'Website',
              href: 'https://cow.fi',
            },
            {
              label: 'Snapshot',
              href: 'https://snapshot.org/#/cow.eth',
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} CoW Protocol`,
    },
    prism: {
      theme: githubTheme,
      darkTheme: nightOwlTheme,
      additionalLanguages: ['solidity', 'json', 'toml'],
    },
    mermaid: {
      theme: { light: 'neutral', dark: 'dark' },
      options: {
        fontFamily: "'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif",
      },
    },
    colorMode: {
      defaultMode: 'light',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
  } satisfies Preset.ThemeConfig,
}

module.exports = config

import { themes as prismThemes, type PrismTheme } from 'prism-react-renderer'
import type { Config } from '@docusaurus/types'
import type * as Preset from '@docusaurus/preset-classic'

import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'

const baseUrl = '/'
const withBaseUrl = (assetPath: string) => `${baseUrl}${assetPath.replace(/^\/+/, '')}`

const cowLightPrismTheme: PrismTheme = {
  plain: {
    ...prismThemes.github.plain,
    backgroundColor: '#FFFFFF',
  },
  styles: [
    ...prismThemes.github.styles,
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#6E6A61', fontStyle: 'italic' },
    },
    {
      types: ['string', 'attr-value'],
      style: { color: '#A9224C' },
    },
    {
      types: [
        'entity',
        'url',
        'symbol',
        'number',
        'boolean',
        'variable',
        'constant',
        'property',
        'regex',
        'inserted',
      ],
      style: { color: '#0D6768' },
    },
    {
      types: ['atrule', 'keyword', 'attr-name', 'selector'],
      style: { color: '#006884' },
    },
    {
      types: ['function', 'deleted', 'tag'],
      style: { color: '#A22633' },
    },
  ],
}

const cowDarkPrismTheme: PrismTheme = {
  plain: {
    ...prismThemes.dracula.plain,
    backgroundColor: '#1E1617',
  },
  styles: [
    ...prismThemes.dracula.styles,
    {
      types: ['comment'],
      style: { color: '#8797CA' },
    },
  ],
}

const config: Config = {
  title: 'CoW Protocol Documentation',
  tagline: 'The leading intents-based DEX aggregation protocol',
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
          rehypePlugins: [rehypeKatex],
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl: 'https://github.com/cowprotocol/docs/tree/main',
        },
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    [
      '@docusaurus/plugin-ideal-image',
      {
        disableInDev: false,
        lazyLoad: true,
      },
    ],
    [
      '@docusaurus/plugin-google-gtag',
      {
        trackingID: 'G-FC7FBG6T06',
        anonymizeIP: true,
      },
    ],
    [
      'docusaurus-plugin-llms',
      {
        generateLLMsTxt: true,
        generateLLMsFullTxt: true,
        // vercel.json serves .md as text/plain because some AI readers reject text/markdown.
        generateMarkdownFiles: true,
        preserveDirectoryStructure: false,
        useRelativeUrls: true,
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
      title: 'Documentation - CoW DAO',
      logo: {
        alt: 'Documentation - CoW DAO',
        src: 'img/cow-logo.svg',
        srcDark: 'img/cow-logo-dark.svg',
        href: '/',
        target: '_self',
        width: 160,
        height: 30,
        className: 'custom-navbar-logo-class',
        style: {
          width: '160px',
          height: '30px',
          margin: 'auto 12px auto 0',
        },
      },
    },
    footer: {
      style: 'dark',
      links: [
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
              label: 'GitHub',
              href: 'https://github.com/cowprotocol',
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
      theme: cowLightPrismTheme,
      darkTheme: cowDarkPrismTheme,
      additionalLanguages: ['solidity', 'json', 'toml'],
    },
    colorMode: {
      defaultMode: 'light',
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
    algolia: {
      appId: '9SHPK9O441',
      apiKey: '03080030278ba4994327d955f694f2a4',
      indexName: 'cow',
    },
  } satisfies Preset.ThemeConfig,
}

module.exports = config

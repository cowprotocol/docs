import React from 'react'
import clsx from 'clsx'
import {ThemeClassNames} from '@docusaurus/theme-common'
import {useDoc, useDocsSidebar, useSidebarBreadcrumbs} from '@docusaurus/plugin-content-docs/client'
import Heading from '@theme/Heading'
import Link from '@docusaurus/Link'
import MDXContent from '@theme/MDXContent'
import AiActionsDropdown from '@site/src/components/AiActionsDropdown'
import {ChainSwitch, type ChainSwitchConfig} from '@site/src/components/prototype/ChainSwitch'

// Page header, the same on every page:
//   section name (eyebrow) on the left, page actions on the right,
//   then the title, then the description from the front matter if there is one.
//
// The header renders the title itself, so a `# Title` written in the Markdown body
// is hidden by theme.css. That keeps the description directly under the title.
//
// Landing pages (front matter `landing: true`) opt out and get the wide layout.
export default function DocItemContent({children}: {children: React.ReactNode}) {
  const {metadata, frontMatter} = useDoc()
  const sidebar = useDocsSidebar()
  const isBuild = sidebar?.name === 'build' || sidebar?.name === 'buildSolana'
  const switchItem = isBuild
    ? sidebar.items.find(item => item.type === 'html' && item.customProps?.chainSwitch)
    : undefined
  const switchConfig = switchItem?.customProps?.chainSwitch as ChainSwitchConfig | undefined
  const eyebrow = useSidebarBreadcrumbs()?.at(-2)?.label
  const {landing, build_landing: buildLanding, title_break_before: suffix} = frontMatter as {
    landing?: boolean
    build_landing?: boolean
    title_break_before?: string
  }
  const description = frontMatter.description
  const title = suffix && metadata.title.endsWith(suffix)
    ? <>{metadata.title.slice(0, -suffix.length)}<wbr />{suffix}</>
    : metadata.title

  return (
    <div className={clsx(ThemeClassNames.docs.docMarkdown, 'markdown', landing && 'cow-landing', buildLanding && 'cow-build-landing')}>
      {switchConfig && (
        <div className="cow-article-chain-switch">
          <ChainSwitch config={switchConfig} />
        </div>
      )}
      {metadata.id === 'README' && (
        <>
          <a className="cow-home-bookmark" id="how-to-use-cow-daos-documentation" href="#what-do-you-want-to-do">Choose a documentation guide ↓</a>
          <Link className="cow-home-bookmark" id="what-is-cow-protocol" to="/cow-protocol">Read the introduction to CoW Protocol →</Link>
          <Link className="cow-home-bookmark" id="governance" to="/governance">Open CoW DAO governance →</Link>
          <Link className="cow-home-bookmark" id="documentation-for-ai-agents" to="/llms">Open documentation for AI agents →</Link>
        </>
      )}
      {!landing && (
        <>
          <div className="cow-page-head">
            <span className="cow-eyebrow">{eyebrow}</span>
            <AiActionsDropdown docId={metadata.id} />
          </div>
          {!frontMatter.hide_title && (
            <header className="cow-title">
              <Heading as="h1">{title}</Heading>
              {description && <p className="cow-description">{description}</p>}
            </header>
          )}
        </>
      )}
      <MDXContent>{children}</MDXContent>
    </div>
  )
}

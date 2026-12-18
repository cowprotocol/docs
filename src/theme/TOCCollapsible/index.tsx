import React from 'react'
import {useThemeConfig} from '@docusaurus/theme-common'
import OriginalTOCCollapsible from '@theme-original/TOCCollapsible'
import type {Props} from '@theme/TOCCollapsible'

export default function TOCCollapsible(props: Props) {
  const {tableOfContents} = useThemeConfig()
  const min = props.minHeadingLevel ?? tableOfContents.minHeadingLevel
  const max = props.maxHeadingLevel ?? tableOfContents.maxHeadingLevel

  // The stock layout checks the raw TOC before TOCItems applies this range.
  if (!props.toc.some(({level}) => level >= min && level <= max)) return null

  return <OriginalTOCCollapsible {...props} />
}

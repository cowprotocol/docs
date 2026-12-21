import React, {type ComponentProps} from 'react'
import CodeInline from '@theme/CodeInline'
import OriginalMDXComponents from '@theme-original/MDXComponents'

export default {
  ...OriginalMDXComponents,
  'cow-table-code': CodeInline,
  table: (props: ComponentProps<'table'>) => (
    <div className="cow-table-scroll">
      <table {...props} />
    </div>
  ),
}

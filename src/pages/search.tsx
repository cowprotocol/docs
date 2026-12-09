import React from 'react'
import {useQueryString} from '@docusaurus/theme-common'
import useIsBrowser from '@docusaurus/useIsBrowser'
import Layout from '@theme/Layout'
import Search from '../search/Search'
import styles from '../search/styles.module.css'

export default function SearchPage() {
  const [query, setQuery] = useQueryString('q')
  const isBrowser = useIsBrowser()

  return (
    <Layout title="Search documentation" noFooter>
      <main className={styles.page}>
        <h1>Search documentation</h1>
        <Search query={query} onQuery={setQuery} readOnly={!isBrowser} />
      </main>
    </Layout>
  )
}

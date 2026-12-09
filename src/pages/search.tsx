import React from 'react'
import {useHistory, useLocation} from '@docusaurus/router'
import useIsBrowser from '@docusaurus/useIsBrowser'
import Layout from '@theme/Layout'
import Search from '../search/Search'
import styles from '../search/styles.module.css'

export default function SearchPage() {
  const history = useHistory()
  const {search, pathname} = useLocation()
  const isBrowser = useIsBrowser()
  const query = isBrowser ? (new URLSearchParams(search).get('q') ?? '') : ''
  function updateQuery(value: string) {
    const params = new URLSearchParams(search)
    if (value) params.set('q', value)
    else params.delete('q')
    history.replace({pathname, search: params.toString()})
  }
  return (
    <Layout title="Search documentation" noFooter>
      <main className={styles.page}>
        <h1>Search documentation</h1>
        <Search query={query} onQuery={updateQuery} />
      </main>
    </Layout>
  )
}

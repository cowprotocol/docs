import React, { useEffect, useState } from 'react'
import Head from '@docusaurus/Head'

import styles from './MevBlockerInterstitial.module.css'

const REDIRECT_URL = 'https://docs.mevblocker.io/'
const ANNOUNCEMENT_URL = 'https://forum.cow.fi/t/3222/15'
const DELAY_SECONDS = 10

const MevBlockerInterstitial = () => {
  const [remaining, setRemaining] = useState(DELAY_SECONDS)

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)

    const timeoutId = window.setTimeout(() => {
      window.location.replace(REDIRECT_URL)
    }, DELAY_SECONDS * 1000)

    return () => {
      window.clearInterval(intervalId)
      window.clearTimeout(timeoutId)
    }
  }, [])

  const secondLabel = remaining === 1 ? 'second' : 'seconds'

  return (
    <>
      <Head>
        <link rel="canonical" href={REDIRECT_URL} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600;700;800&display=swap"
          rel="stylesheet"
        />
        <title>MEV Blocker Update</title>
      </Head>
      <noscript>
        <meta httpEquiv="refresh" content={`${DELAY_SECONDS}; url=${REDIRECT_URL}`} />
      </noscript>
      <section className={styles.card}>
        <h1 className={styles.title}>MEV Blocker has been acquired.</h1>
        <p className={styles.announcement}>
          Read the acquisition update from{' '}
          <a
            className={styles.announcementLink}
            href={ANNOUNCEMENT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            CoW Foundation
          </a>
          .
        </p>
        <p className={styles.countdown}>
          Opening the new documentation in {remaining} {secondLabel}.
        </p>
        <a className={styles.button} href={REDIRECT_URL}>
          Open MEV Blocker docs
        </a>
      </section>
    </>
  )
}

export default MevBlockerInterstitial

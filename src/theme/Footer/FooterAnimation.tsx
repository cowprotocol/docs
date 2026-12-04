import React from 'react'
import useBaseUrl from '@docusaurus/useBaseUrl'

import styles from './styles.module.css'

const MARQUEE_ITEMS = ['first', 'second', 'third', 'fourth']

export default function FooterAnimation() {
  const cowImage = useBaseUrl('/img/cowfi/flying-wink-cow-dark-mode.svg')

  return (
    <div className={styles.marquee} aria-hidden="true">
      <div className={styles.marqueeTrack}>
        {MARQUEE_ITEMS.map((item) => (
          <div className={styles.marqueeItem} key={item}>
            <span>MOOOOOOOOOOOOOOOOOO</span>
            <img src={cowImage} width={192} height={110} alt="" />
          </div>
        ))}
      </div>
    </div>
  )
}

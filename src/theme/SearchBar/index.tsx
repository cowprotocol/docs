import React, {useEffect, useRef, useState} from 'react'
import {Search as SearchIcon, X} from 'lucide-react'
import Search from '../../search/Search'
import styles from '../../search/styles.module.css'

export default function SearchBar() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [modifier, setModifier] = useState('Ctrl')
  const show = () => {
    setQuery('')
    dialog.current?.showModal()
    setOpen(true)
  }
  const close = () => dialog.current?.close()
  useEffect(() => {
    setModifier(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl')
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return
      const target = event.target as HTMLElement
      const editing = target.isContentEditable || !!target.closest('input,textarea,select,[role="textbox"]')
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) ||
          (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !dialog.current?.open)) {
        event.preventDefault()
        if (dialog.current?.open) close()
        else show()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <>
      <button type="button" className={`DocSearch-Button ${styles.trigger}`} aria-label="Search documentation"
        aria-haspopup="dialog" aria-expanded={open} onClick={show}>
        <span className={`DocSearch-Button-Container ${styles.triggerInner}`}>
          <SearchIcon className="DocSearch-Search-Icon" aria-hidden="true" />
          <span className={`DocSearch-Button-Placeholder ${styles.hint}`}>Search</span>
        </span>
        <span className={`DocSearch-Button-Keys ${styles.hint}`} aria-hidden="true">
          <kbd className="DocSearch-Button-Key">{modifier} K</kbd>
        </span>
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-label="Search documentation" onClose={() => setOpen(false)}
        onClick={event => {
          if (event.target !== dialog.current) return
          const rect = dialog.current.getBoundingClientRect()
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
        }}>
        {open && <>
          <div className={styles.dialogHeader}><strong>Search documentation</strong>
            <button type="button" aria-label="Close search" className={styles.close} onClick={close}><X size={18} /></button>
          </div>
          <Search compact query={query} onQuery={setQuery} onNavigate={close} />
        </>}
      </dialog>
    </>
  )
}

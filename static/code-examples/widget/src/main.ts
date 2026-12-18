import { params } from './config'
import { mountWidget } from './dom'
import { listeners } from './events'
import './style.css'

const container = document.querySelector<HTMLElement>('#widget')
const status = document.querySelector<HTMLElement>('#status')
if (!container || !status) throw new Error('Missing accessible widget container/status')
const report = (message: string) => { status.textContent = message }
let widget: ReturnType<typeof mountWidget> | undefined
function mount() {
  widget?.destroy() // never create twice over a live instance
  try {
    widget = mountWidget(container!, {
      params, listeners: listeners(report),
      onReady: () => report('Widget ready; no wallet connected by this host'),
      onLoadingError: () => report('Widget did not become ready. Check network/CSP and use Remount.'),
    })
  } catch { report('Unable to mount widget. Check configuration and browser console privately.') }
}
mount()
document.querySelector('#theme')?.addEventListener('click', () => widget?.updateParams({ theme: 'dark' }))
document.querySelector('#unmount')?.addEventListener('click', () => { widget?.destroy(); report('Widget removed') })
document.querySelector('#mount')?.addEventListener('click', mount)
window.addEventListener('pagehide', () => widget?.destroy(), { once: true })
if (import.meta.hot) import.meta.hot.dispose(() => widget?.destroy())

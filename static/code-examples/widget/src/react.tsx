import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { WidgetPanel } from './ReactWidget'
import './style.css'

const container = document.getElementById('app')
if (!container) throw new Error('Missing app container')
const root = createRoot(container)
root.render(<StrictMode><WidgetPanel /></StrictMode>)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())

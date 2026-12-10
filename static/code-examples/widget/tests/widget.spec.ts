import { test, expect, type Page } from '@playwright/test'

const origin = 'https://swap.cow.fi'
const fixture = `<!doctype html><html><body><h1>Mock widget frame — not CoW Swap</h1><script>
window.messages=[];
addEventListener('message',e=>{messages.push(e.data)});
window.send=(data)=>parent.postMessage(data,'http://127.0.0.1:4173');
send({key:'cowSwapWidget',method:'ACTIVATE'});
send({key:'cowSwapWidget',method:'READY'});
</script></body></html>`
async function prepare(page: Page) {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.fulfill({ contentType: 'text/html', body: fixture })
    if (url.hostname === '127.0.0.1') return route.continue()
    return route.abort() // deterministic tests cannot contact external services
  })
  await page.goto('/tests/harness.html')
  await page.waitForFunction(() => !!(window as any).test)
}
async function frame(page: Page) {
  await expect(page.locator('iframe')).toHaveCount(1)
  await expect.poll(() => page.frames().find(f => f.url().startsWith(origin))?.url()).toBeTruthy()
  return page.frames().find(f => f.url().startsWith(origin))!
}
async function rpc(page: Page, method = 'eth_chainId', id = 77) {
  const f = await frame(page)
  await f.evaluate(({ method, id }) => (window as any).send({ key: 'cowSwapIframeRpcProviderTransport', method: 'PROVIDER_RPC_REQUEST', rpcRequest: { jsonrpc: '2.0', id, method, params: [] } }), { method, id })
  await expect.poll(() => f.evaluate(id => (window as any).messages.some((m: any) => m.method === 'PROVIDER_RPC_RESPONSE' && m.rpcResponse.id === id), id)).toBe(true)
}
async function toast(page: Page, message: string) {
  await (await frame(page)).evaluate(message => (window as any).send({ key: 'cowSwapWidget', method: 'EMIT_COW_EVENT', event: 'ON_TOAST_MESSAGE', payload: { message, messageType: 'SWAP_SIGNING_ERROR', data: { type: 'REJECTED', message: 'Synthetic signing rejection' } } }), message)
}

test('DOM lifecycle: complete param update, listener replacement/removal, repeated mount/dispose', async ({ page }) => {
  await prepare(page)
  await page.evaluate(() => (window as any).test.mount())
  const f = await frame(page)
  await expect(page.locator('iframe')).toHaveAttribute('title', 'CoW Swap trading widget')
  await toast(page, 'first')
  await expect.poll(() => page.evaluate(() => (window as any).test.received.filter((v: any) => v === 'first').length)).toBe(1)
  for (let n = 0; n < 3; n++) await page.evaluate(() => (window as any).test.replaceListeners())
  await toast(page, 'once')
  await expect.poll(() => page.evaluate(() => (window as any).test.received.filter((v: any) => v === 'once').length)).toBe(1)
  await page.evaluate(() => (window as any).test.update({ theme: 'dark' }))
  await expect.poll(() => f.evaluate(() => (window as any).messages.some((m: any) => m.method === 'UPDATE_PARAMS' && m.urlParams.search.includes('theme=dark') && m.appParams.appCode === 'cow-docs-widget'))).toBe(true)
  await page.evaluate(() => (window as any).test.update({ rootStyle: {} }))
  const styles = await page.locator('#host').evaluate(el => [el.style.maxWidth, el.style.height])
  expect(styles).toEqual(['', ''])
  await page.evaluate(() => (window as any).test.clearListeners())
  await toast(page, 'unsubscribed'); await page.waitForTimeout(50)
  expect(await page.evaluate(() => (window as any).test.received.includes('unsubscribed'))).toBe(false)
  for (let n = 0; n < 3; n++) {
    await page.evaluate(() => { (window as any).test.destroy(); (window as any).test.destroy(); (window as any).test.mount() })
    await frame(page)
  }
  await page.evaluate(() => (window as any).test.destroy())
  await expect(page.locator('iframe')).toHaveCount(0)
})

test('actual transport rejects wrong origin and wrong window; local source exception remains origin checked', async ({ page }) => {
  await prepare(page); await page.evaluate(() => (window as any).test.mount()); await frame(page)
  await page.evaluate(() => {
    const source = document.querySelector('iframe')!.contentWindow
    for (const [origin, frameSource] of [['https://evil.invalid', source], ['https://swap.cow.fi', window]]) {
      window.dispatchEvent(new MessageEvent('message', { origin: origin as string, source: frameSource as Window, data: { key: 'cowSwapWidget', method: 'EMIT_COW_EVENT', event: 'ON_TOAST_MESSAGE', payload: { message: 'forged' } } }))
    }
  })
  await page.waitForTimeout(50)
  expect(await page.evaluate(() => (window as any).test.received.includes('forged'))).toBe(false)
  await toast(page, 'genuine')
  await expect.poll(() => page.evaluate(() => (window as any).test.received.includes('genuine'))).toBe(true)
  const result = await page.evaluate(() => {
    let count = 0
    const t = (window as any).test.widgetIframeTransport
    const callback = t.listenToMessageFromWindow(window, document.querySelector('iframe')!.contentWindow, 'READY', () => count++, 'http://localhost:9999')
    window.dispatchEvent(new MessageEvent('message', { origin: 'http://localhost:9999', source: null, data: { key: 'cowSwapWidget', method: 'READY' } }))
    window.dispatchEvent(new MessageEvent('message', { origin: 'http://evil.invalid', source: null, data: { key: 'cowSwapWidget', method: 'READY' } }))
    t.stopListeningWindowListener(window, callback)
    return count
  })
  expect(result).toBe(1)
})

test('provider RPC/events/errors and provider replacement use package bridge with one active request', async ({ page }) => {
  await prepare(page)
  await page.evaluate(() => (window as any).test.mount((window as any).test.a))
  await rpc(page)
  expect(await page.evaluate(() => (window as any).test.a.calls)).toEqual(['eth_chainId'])
  expect(await page.evaluate(() => (window as any).test.a.count())).toBe(5)
  await page.evaluate(() => { (window as any).test.a.emit('accountsChanged', []); (window as any).test.a.emit('chainChanged', '0x64') })
  const f = await frame(page)
  await expect.poll(() => f.evaluate(() => (window as any).messages.filter((m: any) => m.method === 'PROVIDER_ON_EVENT').length)).toBe(2)
  await rpc(page, 'personal_sign', 78)
  expect(await f.evaluate(() => (window as any).messages.find((m: any) => m.rpcResponse?.id === 78).rpcResponse.error.code)).toBe(4001)
  await page.evaluate(() => (window as any).test.provider((window as any).test.b))
  await rpc(page, 'eth_accounts', 79)
  expect(await page.evaluate(() => (window as any).test.a.count())).toBe(0)
  expect(await page.evaluate(() => (window as any).test.b.calls)).toEqual(['eth_accounts'])
  await page.evaluate(() => (window as any).test.destroy())
  expect(await page.evaluate(() => (window as any).test.b.count())).toBe(0)
})

test('popup-restricted host pauses on disconnect and resumes with the selected provider', async ({ page }) => {
  await prepare(page)
  await page.evaluate(() => {
    const host = (window as any).test
    host.mount(host.a)
    host.update({ disableWindowOpen: true })
    host.provider(undefined)
    host.update({ theme: 'dark' })
    host.replaceListeners()
  })
  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(page.locator('#host')).toContainText('Reconnect')
  expect(await page.evaluate(() => (window as any).test.a.count())).toBe(0)
  await page.evaluate(() => (window as any).test.provider((window as any).test.b))
  const f = await frame(page)
  await expect(page.locator('iframe')).not.toHaveAttribute('sandbox', /allow-popups/)
  expect(f.url()).toContain('theme=dark')
  await rpc(page)
  expect(await page.evaluate(() => (window as any).test.b.calls)).toEqual(['eth_chainId'])
  await toast(page, 'after reconnect')
  await expect.poll(() => page.evaluate(() => (window as any).test.received)).toContain('after reconnect')
  await page.evaluate(() => (window as any).test.destroy())
})

test('pinned raw in-place provider update reproduces duplicate RPC limitation, kept out of example path', async ({ page }) => {
  await prepare(page); await page.evaluate(() => (window as any).test.rawMount()); await frame(page)
  await page.evaluate(() => (window as any).test.rawUpdate())
  await rpc(page)
  // Regression evidence for iframe-transport 2.3.15: old wrapper is not detached.
  await expect.poll(() => page.evaluate(() => (window as any).test.b.calls.length)).toBe(2)
  await page.evaluate(() => (window as any).test.rawDestroy())
  expect(await page.evaluate(() => (window as any).test.a.count() + (window as any).test.b.count())).toBe(0)
})

test('React actual component in StrictMode supports update, provider-key remount and cleanup', async ({ page }) => {
  await prepare(page)
  await page.evaluate(() => (window as any).test.renderReact((window as any).test.a))
  await rpc(page)
  expect(await page.evaluate(() => (window as any).test.a.calls.length)).toBe(1)
  expect(await page.evaluate(() => (window as any).test.a.count())).toBe(5)
  await page.getByRole('button', { name: 'Dark theme' }).click()
  await expect(page.locator('iframe')).toHaveCount(1)
  await page.evaluate(() => (window as any).test.renderReact((window as any).test.b))
  await expect.poll(() => page.evaluate(() => (window as any).test.a.count())).toBe(0)
  await expect.poll(() => page.evaluate(() => (window as any).test.b.count())).toBe(5)
  await rpc(page, 'eth_accounts', 80)
  expect(await page.evaluate(() => (window as any).test.a.count())).toBe(0)
  expect(await page.evaluate(() => (window as any).test.b.calls.length)).toBe(1)
  await page.getByRole('button', { name: 'Unmount', exact: true }).click()
  await expect(page.locator('iframe')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).test.b.count())).toBe(0)
  await page.getByRole('button', { name: 'Remount', exact: true }).click(); await frame(page)
  await page.evaluate(() => (window as any).test.unmountReact())
  await expect(page.locator('iframe')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).test.b.count())).toBe(0)
})

test('parameter validation, real defaults and captured appCode remount', async ({ page }) => {
  await prepare(page)
  const safe = await page.evaluate(() => (window as any).test.sanitizeWidgetBaseUrl('javascript:alert(1)', true)).catch(() => 'rejected')
  expect(safe).toBe('rejected')
  await page.evaluate(() => (window as any).test.rawDefault()); await frame(page)
  const sizing = await page.locator('#host').evaluate(el => ({ width: el.style.width, height: el.style.height }))
  expect(sizing).toEqual({ width: '', height: '' })
  await expect(page.locator('iframe')).toHaveAttribute('src', /#\/1\/widget\/swap\/_\/_\?palette=null/)
  await page.evaluate(() => {
    (window as any).test.rawDestroy(); (window as any).test.mount();
    (window as any).previousFrame = document.querySelector('iframe');
    (window as any).test.update({ appCode: 'new-app' });
  })
  await expect(page.locator('iframe')).toHaveCount(1)
  expect(await page.evaluate(() => (window as any).previousFrame.isConnected)).toBe(false)
  const replacement = await frame(page)
  await expect.poll(() => replacement.evaluate(() => (window as any).messages.some((m: any) => m.method === 'UPDATE_PARAMS' && m.appParams.appCode === 'new-app'))).toBe(true)
})

for (const viewport of [{ width: 1280, height: 900 }, { width: 360, height: 800 }]) {
  test(`mock-frame DOM and React smoke at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await prepare(page)
    for (const entry of ['/', '/react.html']) {
      await page.goto(entry)
      await frame(page)
      await expect(page.getByRole('region', { name: 'CoW Swap trading' })).toBeVisible()
      const box = await page.locator('iframe').boundingBox()
      expect(box!.width).toBeLessThanOrEqual(viewport.width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.getByRole('button', { name: 'Unmount', exact: true }).click()
      await expect(page.locator('iframe')).toHaveCount(0)
    }
  })
}

test('loading timeout reports an error; destruction cancels later error callbacks', async ({ page }) => {
  await prepare(page)
  await page.route('https://swap.cow.fi/**', route => route.fulfill({ contentType: 'text/html', body: '<h1>Unready mock frame</h1>' }))
  await page.clock.install()
  await page.evaluate(() => (window as any).test.mount())
  await frame(page)
  await page.clock.fastForward(30_001)
  await expect(page.locator('.cow-widget-loading-error')).toBeVisible()
  expect(await page.evaluate(() => (window as any).test.received.includes('loading-error'))).toBe(true)
  await page.evaluate(() => { (window as any).test.destroy(); (window as any).test.received.length = 0; (window as any).test.mount(); (window as any).test.destroy() })
  await page.clock.fastForward(30_001)
  expect(await page.evaluate(() => (window as any).test.received.includes('loading-error'))).toBe(false)
})

import { access, constants } from 'node:fs/promises'

const overview = new URL('../docs/cow-protocol/reference/sdks/cow-sdk/README.mdx', import.meta.url)

try {
  await access(overview, constants.R_OK)
} catch {
  console.error('Restore the checked-in TypeScript SDK overview at docs/cow-protocol/reference/sdks/cow-sdk/README.mdx before building or starting the site.')
  process.exitCode = 1
}

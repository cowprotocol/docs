# Rehearse the URL change

The [route plan](route-plan.json) proposes final slugs for the Protocol, Build, Solvers, Reference and CoW Swap guides. Governance retains its root. The prototype continues to serve its existing URLs. Review the candidate alongside the [current Vercel rules](../../vercel.json).

## Produce the complete map

From the repository root, build the preview and run the offline auditor with Python 3.9 or later. The report includes every published or rendered page, its proposed canonical path, and every candidate redirect in evaluation order.

```sh
npm run build
python3 -B prototype/release/test_audit_routes.py
python3 prototype/release/audit-routes.py --report /tmp/cow-docs-route-report.json
```

| Report field | Review use |
| --- | --- |
| `pages` | Look up a published URL or a preview-only page, including pages that keep their URL. |
| `candidateRedirects` | Inspect each old source, final destination and HTTP status. Historical rules retain their original `statusCode` or `permanent` setting. Proposed new aliases use 301. |
| `missingBookmarks` | Find an incoming page and fragment whose destination lacks that article ID. Add a meaningful anchor to its corresponding section and rebuild. |
| `errors` | Locate a fixed destination fragment or a published or preview route that cannot reach its content. Conflicting canonical owners, reserved slugs, redirect loops and unsupported matcher syntax also fail the command. |

The auditor assigns each rendered page a single final URL. A `moves` entry carries the current article and its IDs to a new slug. A `consolidations` entry forwards a retired URL to another page or section. Slugs absent from both lists stay in place. The report includes the static fixture HTML, 404, search and review pages so another article cannot claim their paths. Their presence in this check does not determine the production packaging policy.

The model resolves inherited rules to their final page and rejects a canonical URL shadowed by an old source. It checks the existing MEV Blocker wildcard and both explicit trailing-slash pairs. Unknown matcher forms fail and need a dedicated case. URL fragments remain browser-side. A redirect without a destination fragment carries the incoming bookmark forward. A redirect to a named section deliberately selects that section. The check compares decoded IDs against the rendered article and checks every section named by an outgoing rule.

## Exercise the redirects over HTTP

The loopback test consumes the generated report. It starts an ephemeral HTTP server on `127.0.0.1`, matches the candidate rules in order with Node's `URLPattern`, and serves the existing rendered HTML at the proposed final paths. It uses Node 24 and the Playwright version pinned in the Widget fixture. With those packages in the npm cache and Chromium installed locally, run the following from the repository root. Set the executable to your local Chromium or Chrome binary.

```sh
npm ci --offline --ignore-scripts --prefix static/code-examples/widget
NODE_PATH="$PWD/static/code-examples/widget/node_modules" \
  PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium \
  node prototype/release/rehearse-http.cjs /tmp/cow-docs-route-report.json
```

Both brand and neutral builds passed. The rehearsal checks each of the 392 rule rows in both slash forms, with and without a query containing an encoded space, repeated keys and an empty value. This makes 1,568 requests against the redirect rules per build. It checked the exact first response and Location header for all 16 historical solver paths, the MEV wildcard and the explicit trailing-slash rules. The original status settings produced 385 permanent 301 responses and seven temporary 307 responses. Every one of the 205 proposed terminal paths served the bytes of its expected built HTML. The local policy accepts either form of each old source in a single hop to its final URL. Adding a slash to any of the 204 non-root terminal URLs returns 308 to its slashless canonical and preserves the query. An unknown test path returned 404. [Vercel redirect status settings](https://vercel.com/docs/project-configuration/vercel-json#redirect-object-definition)

Ten Chromium navigations check the final browser URL and, for named sections, the element selected by `:target`. They covered the homepage governance link, the variation selector in the old SDK integration bookmark, both slash forms of the moved quickstart, the appData trailing-slash alias, an explicit destination fragment replacing an incoming fragment, solver slippage accounting, a category link and a slash-suffixed bookmark to the tutorials index, and a nested MEV URL. Browser requests were confined to loopback and JavaScript was disabled to test native HTTP and fragment handling against static HTML.

The rehearsal models the intended query and slash handling. Final-route hydration, generated head tags and the Vercel edge implementation require the release preview described below.

## Decisions for reviewers

- The 16 historical `/solvers/…` sources remain available. Solver onboarding, competition and interface reference pages have separate new slugs. Historical links to the input auction, output solutions, slippage accounting and local testing now reach those topics directly.
- The public categories spanned audiences. The tutorials index leads to application, Explorer, solver and developer guides. The API, contracts and core reference categories lead to sections of the Reference landing. The old programmatic *contracts* category had one child, the TWAP contract specification, and keeps that destination.
- The hook parameter specification retains its own Reference page. The flash-loan page on lender authorization retains its two distinct collateral-transfer cases. Both have published section bookmarks and material beyond the high-level feature guide.
- Of the former benefits pages, additional benefits leads to price improvement and trading arbitrary intents leads to the guide to order types. The building tutorial retired its statement about examples and now leads to the examples hub, which also links to support.
- Twenty-five historical redirects pointed to ten tutorials on `learn.cow.fi`. The replacement table uses the corresponding in-site guides for quoting, signing, posting, order tracking, allowance, appData, cancellation and pre-signing. The limit-order links preserve the caller-selected price and lead to the fixed-price example, allowance, signing, posting or status for the corresponding step. Other exceptions send subgraph queries to the GraphQL example, Safe allowance and execution to the Safe trading guide, EOA signing to EIP-712, the ERC-1271 tutorial to the contract-wallet guide and hook examples to hook dApp development. The hook guide documents the integration workflow. It does not reproduce every historical demo.
- The historical destination `/cow-protocol/reference/core/auctions/slippage` lacked a built page. Its replacement is the accounting guide's slippage section. Two historical MEV paths already match the acquisition-notice wildcard. Their candidate redirects go straight to `/mevblocker`. That notice retains its existing HTML handoff to [the MEV Blocker documentation](https://docs.mevblocker.io/).

## Refresh the public evidence

The [published inventory](published-bookmarks.json) records the 125 routes in the [production sitemap](https://docs.cow.fi/sitemap.xml) and 797 article IDs from their rendered HTML on 23 November 2026. Browser chrome, navigation and theme IDs are outside the inventory. The audit also reads article IDs from the current local build, including bookmarks introduced since that snapshot.

To compare a new production snapshot, use the explicit read-only network command below. It checks each page's canonical tag, including the existing MEV Blocker exception, and writes the result after the full crawl succeeds. Review added and removed routes and IDs before accepting a snapshot refresh. Retain known bookmarks in compatibility checks when production drops an ID between snapshots.

```sh
python3 prototype/release/audit-routes.py --capture-published /tmp/cow-docs-published.json
diff -u prototype/release/published-bookmarks.json /tmp/cow-docs-published.json
```

## At cutover

Use `moves` to set the actual document slugs and update generated navigation, internal links, canonicals, sitemap and the search index in the same release. Use the reviewed `candidateRedirects` array for the redirect configuration. Remove retired pages only after their new destinations contain the required content and bookmarks. Rebuild at the final URLs and verify the deployed host's response status, Location, query strings, trailing-slash handling, wildcard and browser fragment behavior on a preview of that release. The offline rehearsal validates the proposed routing graph and the corresponding content in today's build. The future slugs need the cutover to become directly routable.

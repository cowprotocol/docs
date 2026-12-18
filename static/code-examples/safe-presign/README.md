# Safe pre-sign handoff checks

The executable TypeScript is in the [Safe guide](../../../docs/build/guides/trade-from-a-safe.mdx).

Run `bash scripts/check-safe-presign.sh` from the site root. The checks
extract and typecheck the displayed blocks, exercise the exact Safe approval
and authorization calls with fixtures, and deploy the pinned Safe and
Settlement artifacts to an in-memory chain for threshold, revocation and
invalidation checks. These tests make no live RPC or Order Book calls.

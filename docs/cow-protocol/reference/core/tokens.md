---
description: "Check EVM token pricing and transfer requirements, Solana mint compatibility, and how to make a new ERC-20 tradable."
---

# Supported tokens

An ordinary EVM sell order uses an [ERC-20](https://eips.ethereum.org/EIPS/eip-20) token. To sell the chain’s native currency, use the [native-token flow](/build/guides/native-tokens). A token implementing the ERC-20 interface can still have transfer restrictions or charge a transfer fee that prevents settlement.

## Requirements

For a quote, the service needs usable token prices and a route for the requested pair, side and amount. The size used for native-price estimation is a deployment setting. Liquidity visible to a solver and the actual transfer behavior both matter. A pool or token-list entry alone cannot establish whether the order will fill.

### Price estimators

Request a quote on the intended deployment with the actual token addresses and base-unit amounts. `404 NoLiquidity` means the service could not price that request. For ordinary orders, an unavailable quote can still allow admission as an out-of-market order. Admission and execution are separate. [Quote errors](/reference/errors#quote-errors) · [Order admission when a quote is unavailable](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/shared/src/order_validation.rs#L1069-L1105)

### Bad token list

The service also checks token compatibility. An explicit rejection of a token can produce `400 UnsupportedToken`. Read the error type and reason before changing the route or trade size. [Token validation](https://github.com/cowprotocol/services/blob/68421fd67eed073ad361b874fcfb9a6173021574/crates/shared/src/order_validation.rs#L806-L824)

## Solana tokens

The Solana Order Book accepts classic SPL Token and compatible Token-2022 mints. Sponsored creation returns `400 UnsupportedToken` for a mint that fails the settlement compatibility check, including a Token-2022 mint that charges a transfer fee or has a charging fee scheduled. A configured transfer hook, a paused or non-transferable mint, or a default-frozen account state can also make the mint unsupported. Quotes run the mint check when sponsoring is configured and the lookup succeeds. Read the error description for the affected mint and reason. [Quote mint check](https://github.com/cowprotocol/services/blob/24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-orderbook/src/infra/api/routes/quote/mod.rs#L780-L806) [Mint validation](https://github.com/cowprotocol/services/blob/24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-orderbook/src/infra/api/routes/mint.rs#L14-L40) · [Token compatibility rules](https://github.com/cowprotocol/services/blob/24756395572d2ab503fe595da5ad103fb73a9082/crates/solana-token/src/lib.rs#L82-L141)

## New `ERC-20` tokens

Have you created a new `ERC-20` and want to make it seemlessly tradeable on CoW Protocol?

- Bootstrap a Uni v2 (or some other well-known AMM) pool with the token (and it's minimum viable liquidity)
- Reach out to solvers to let them know about the best liquidity source and how they can integrate it
- Fill out the [Add Token](https://github.com/cowprotocol/token-lists/issues/new?assignees=&labels=addToken&projects=&template=addTokenForm.yml&title=%5BAddToken%5D+%60SYMBOL%60+on+%60NETWORK%60) form if you want to express your desire to have the token added to CoW Swap's token list

:::caution

Submitting a token to the token list does **not** guarantee that it will be added to the CoW Swap token list.
Even if it's added, doesn't mean an endorsement by the team or CoW DAO.

:::

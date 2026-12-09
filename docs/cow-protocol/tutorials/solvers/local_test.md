---
sidebar_position: 2
description: "Run a solver engine locally, exercise its driver handoff and connect it to shadow Autopilot."
title: "Run a solver locally"
---

Use a CoW services checkout at revision `5d1c273871c06999e5f0118d0326299c8d91cdd8` and its Rust toolchain. Run the commands below from the services repository root. Start with the engine, then add the driver and shadow Autopilot when you want to exercise their HTTP handoff. [Pinned services tree](https://github.com/cowprotocol/services/tree/5d1c273871c06999e5f0118d0326299c8d91cdd8)

## Replay one auction against the engine

The reference baseline engine listens on loopback. In one terminal run:

```sh
cargo run -p solvers -- --addr 127.0.0.1:7872 baseline \
  --config crates/solvers/config/example.baseline.toml
```

Copy the complete [worked auction](/cow-protocol/reference/core/auctions/schema#worked-auction) into `auction.json`. In a second terminal, post it directly to the engine as the driver would:

```sh
curl --fail-with-body --silent --show-error \
  -H 'Content-Type: application/json' --data-binary @auction.json \
  http://127.0.0.1:7872/solve
```

Compare the response with the [expected solution](/cow-protocol/reference/core/auctions/schema#solutions-output). The baseline uses the supplied pool and returns candidate `0` with one fulfillment and one liquidity interaction. When testing your own engine, another valid route or `{"solutions":[]}` is possible. The [upstream test](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/solvers/src/tests/cases/direct_swap.rs) exercises this request against the baseline HTTP handler.

## Exercise the driver handoff with a local fixture

With Foundry’s `anvil` on your path, the pinned driver test creates a local chain and order, starts a driver and a fixture solver, asks the driver to solve, and requests calldata for the selected candidate. Run the ignored test by its exact name and check that **one** test passed. [Driver fixture](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/tests/cases/multiple_solutions.rs#L19-L34)

```sh
cargo test -p driver --lib tests::cases::multiple_solutions::valid -- --ignored --exact
```

## Connect your engine to shadow Autopilot

For a replay through all three services, use a **nonempty recorded current-auction response** from `GET /api/v1/auction` and a matching local EVM RPC with settlement contracts, token state and advancing blocks. This example assumes an Ethereum mainnet fork reporting chain ID 1 at `http://127.0.0.1:8545`. Select a recording whose orders are still valid at the fork’s time. Autopilot reads the Order Book snapshot and sends the auction to the driver. The driver applies balances, enriches the auction and posts the engine-format request to `/solve`. The JSON from the first exercise belongs at this last boundary. [Shadow run loop](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/shadow.rs#L77-L128)

Place the recorded response at `replay/mainnet/api/v1/auction` and serve it locally from a separate terminal:

```sh
python3 -m http.server 9000 --bind 127.0.0.1 --directory replay
```

Save this as `driver.toml`. The example uses an address-only account for dry-run simulation. For representative simulations, use an authorized solver address on the fork and match it in both TOML files. The engine base below matches the first exercise. Configure liquidity sources for your engine if it needs the driver to supply pools. [Dry-run account](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/src/infra/config/file/mod.rs#L439-L449) · [Driver configuration](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/driver/example.toml)

```toml
chain-id = 1
tx-gas-limit = "45000000"

[[solver]]
name = "mysolver"
endpoint = "http://127.0.0.1:7872"
account = "0x1111111111111111111111111111111111111111"
relative-slippage = "0.001"

[submission.public-mempool]
urls = ["http://127.0.0.1:8545"]
```

Start the driver in its own terminal:

```sh
cargo run -p driver -- --addr 127.0.0.1:11088 --ethrpc http://127.0.0.1:8545 --config driver.toml
```

Save this as `autopilot.toml`. The named driver URL ends in `/mysolver`. The shadow source ends in the chain namespace, so the pinned client reads `http://127.0.0.1:9000/mainnet/api/v1/auction`. The last three TOML sections are required by the configuration parser, including in shadow mode. [Minimal configuration](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/configs/src/autopilot/mod.rs#L512-L527) · [Shadow client](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/autopilot/src/infra/shadow/orderbook/mod.rs#L19-L27)

```toml
shadow = "http://127.0.0.1:9000/mainnet"
node-url = "http://127.0.0.1:8545"
chain-id = 1

[[drivers]]
name = "mysolver"
url = "http://127.0.0.1:11088/mysolver"
address = "0x1111111111111111111111111111111111111111"

[fee-policies]

[native-price-estimation]
estimators = [[{ type = "CoinGecko" }]]

[order-quoting]
price-estimation-drivers = []
```

```sh
cargo run --bin autopilot -- --config autopilot.toml
```

On a new block, check the replay server for the auction GET, the driver for `POST /mysolver/solve`, and your engine for `POST /solve` with the auction ID. An unchanged auction ID or block is skipped on subsequent reads. If no engine request arrives, check for an empty snapshot or orders filtered by the driver. A candidate still needs valid chain state and successful simulation to appear as a scored bid. Shadow Autopilot only logs the competition outcome.

For hosted order flow, arrange access to the permissioned current-auction endpoint with onboarding. Use the operator’s agreed network and environment base, for example `https://api.cow.fi/mainnet` for Ethereum production. The client appends `api/v1/auction`. [Deployment bases](/reference/networks-and-deployments) · [Access requirement](https://github.com/cowprotocol/services/blob/5d1c273871c06999e5f0118d0326299c8d91cdd8/crates/orderbook/openapi.yml#L345-L363) · [Shadow onboarding](/cow-protocol/tutorials/solvers/onboard#3-joining-the-shadow-test-competition)

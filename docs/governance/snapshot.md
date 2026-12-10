---
title: "Snapshot (voting)"
description: "See how CoW DAO uses Snapshot to vote on proposals and how its strategies count voting power."
---

# Snapshot (voting)

For [CoW DAO Improvement Proposals (CIPs)](process/#cow-dao-improvement-proposals-cips), [Snapshot](https://snapshot.org/#/cow.eth) weights votes by the vCOW and COW held by or delegated to the voting address, according to the [voting strategies](#snapshot-strategies).

:::tip Voting requirements

For a proposal to pass, it must have a _simple majority_ of **YES** votes **and** a _quorum_ of **35,000,000** votes.

:::

## Settings

| **Parameter** | **Value** |
| --- | --- |
| `voting.type` | Basic |
| `voting.quorum` | 35,000,000 |
| `voting.period` | 7 days |

:::tip

Any change to the snapshot settings requires a CIP to change the [`snapshot` text record on cow.eth](https://app.ens.domains/cow.eth).

:::

:::note

The settings are located in a JSON file that is stored on IPFS, whose hash is referenced in the `snapshot` text record on cow.eth. The JSON file is managed in a [GitHub repository](https://github.com/cowprotocol/snapshot-settings).

:::

### ENS name controller

Snapshot spaces are tied to ENS names. In CoW DAO's case; [cow.eth](https://app.ens.domains/cow.eth). The DAO points the ENS `snapshot` text record to the IPFS configuration. Updating that record requires authority over the ENS name. [Space settings procedure](https://github.com/cowprotocol/snapshot-settings#readme)

### Roles

#### Super admin

CoW DAO controls its space through the ENS record. To change voting strategies, roles or other settings, the main DAO Safe updates that record to point to the approved configuration. [CIP-31](https://forum.cow.fi/t/cip-31-change-cow-daos-cow-eth-snapshot-space-settings/1897)

#### Regular admins

The space lists no regular admins. CIP-31 removed individual admin access and reserved configuration changes to the DAO. [Space settings](https://hub.snapshot.org/api/spaces/cow.eth)

#### Moderators

Moderators can create and delete proposals but cannot change any space parameters. As of CIP-31, there are three community moderators responsible for removing spam proposals.

#### Authors

Authors cannot change any of the space parameters but they are able to create proposals.  As of CIP-31, there are no authors on CoW DAO's snapshot space. An address with at least 10,000 voting power under the space’s strategies can submit a proposal. [CIP-31](https://forum.cow.fi/t/cip-31-change-cow-daos-cow-eth-snapshot-space-settings/1897) · [Governance process](/governance/process)

## Snapshot strategies

To ensure a democratic and fair voting process within the CoW DAO, the organization has implemented a comprehensive snapshot strategy. This strategy employs a multi-faceted approach to determine the voting power of each participant, utilizing a combination of eight strategies based on the balance of `ERC-20` COW and vCOW tokens across different chains and states of delegation. The following table outlines the strategies used:

| Strategy Number | Strategy Description | Token Type | Chain | Delegation Status |
|--- | --- | --- | --- | --- |
| 1 | Balance of `ERC-20`s vCOW | vCOW | Ethereum Mainnet | No |
| 2 | Balance of `ERC-20`s vCOW | vCOW | Gnosis Chain | No |
| 3 | Balance of delegated `ERC-20`s vCOW | vCOW | Ethereum Mainnet | Yes |
| 4 | Balance of delegated `ERC-20`s vCOW | vCOW | Gnosis Chain  | Yes |
| 5 | Balance of `ERC-20`s COW | COW | Ethereum Mainnet | No |
| 6 | Balance of `ERC-20`s COW | COW | Gnosis Chain  | No |
| 7 | Balance of delegated `ERC-20`s COW | COW | Ethereum Mainnet | Yes |
| 8 | Balance of delegated `ERC-20`s COW | COW | Gnosis Chain  | Yes  |

The listed strategies count eligible COW and vCOW balances and delegations on Ethereum and Gnosis Chain at the proposal’s snapshot block. A COW balance bridged to another network is outside these strategies.

To confirm, the current deployed voting strategies can be found [here](https://snapshot.org/#/cow.eth/about).

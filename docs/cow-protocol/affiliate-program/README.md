---
description: "Understand how CoW Swap referrals are attributed, which volume qualifies and how milestone rewards are paid."
title: CoW Swap Affiliate Program
sidebar_label: Overview
sidebar_position: 1
---

The CoW Swap Affiliate Program rewards affiliates and referred traders when referred wallets generate qualifying trading volume on CoW Swap. Rewards are milestone-based and paid in USDC.

The program operates within a governance-approved framework with defined parameters, eligibility requirements, and enforcement rights.

For operational details, see the [Affiliate Program FAQ](/cow-protocol/affiliate-program/faq).

## Definitions

- **Affiliate**: A participant who generates and distributes a referral code or link tied to their wallet
- **Trader**: A wallet that activates an affiliate referral link or code and includes the code in its first non-integrator trade on CoW Swap
- **Attribution window**: The period during which a referred wallet's qualifying volume is attributed to an affiliate
- **Qualifying volume**: Eligible trading volume on CoW Swap counted toward milestone rewards, subject to exclusions

## Program flow

1. An affiliate generates a unique referral code tied to their wallet.
2. A trader activates the code through a referral link or by entering it manually.
3. The new wallet makes its first non-integrator trade with that code.
4. The trader wallet becomes attributed to the affiliate.
5. Qualifying volume is tracked during the attribution window.
6. Rewards are distributed when milestone thresholds are reached.

Attribution is wallet-based and not retroactive.

## Initial launch parameters

The published [Affiliate Program Terms](https://cow.fi/legal/affiliate-program-terms) give the following launch offer. CIP-84 originally specified a default milestone of 500,000 USDC equivalent and authorized the program managers to adjust it. [CIP-84 parameter envelope](https://snapshot.box/#/s:cow.eth/proposal/0xfc6e96cf715be1ca1b36ca65892d8505222368a741933c828a30c6b3e224de28)

- Reward per milestone: `10 USDC` each for the affiliate and the referred trader
- Milestone volume: `250,000 USD` of cumulative qualifying volume
- Attribution window: `90 days`
- Maximum rewardable volume per referred wallet: `50,000,000 USD`
- Rewards are paid weekly in `USDC` through batch transfers

Special codes can set their own reward amount, split, milestone volume, window and volume cap within governance-approved limits. [Code configuration](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/README.md#L65-L76)

## Attribution rules

- Each referred wallet may be attributed to only one affiliate.
- The first non-integrator trade must include the referral code. A prior non-integrator trade without a code makes the wallet ineligible. Volume exclusions are applied separately. [Attribution rules](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/README.md#L96-L112)
- Only volume executed within the attribution window is eligible.
- Volume executed before attribution does not count.

Attribution logic is deterministic and wallet-based.

## Qualifying volume

Qualifying volume includes eligible trades executed on CoW Swap during the attribution window.

The program may exclude:

- Economically non-meaningful swaps
- Low-fee or zero-fee pairs
- Artificial volume generation
- Trades determined to be abusive or manipulative

Eligibility rules may be refined within governance-approved parameters.

## Rewards and payouts

Rewards are triggered when cumulative qualifying volume reaches the defined milestone thresholds.

- Rewards are paid in `USDC`.
- The standard code pays the affiliate on eligible volume aggregated for the code and the trader on that wallet’s own eligible volume. Their milestones can fall in different payout cycles. [How the two rewards are calculated](/cow-protocol/affiliate-program/faq#how-are-rewards-calculated)
- Payouts are processed weekly, typically by Friday.
- A defined data cut-off applies to each payout cycle.
- Rewards may be withheld pending review if suspicious activity is detected.

Payouts are executed as batch transfers.

## Enforcement and disqualification

The program enforces anti-abuse protections to maintain protocol integrity.

Prohibited behavior includes:

- Self-referrals
- Circular referral schemes
- Sybil activity
- Wash trading
- Artificial volume generation
- Misleading or deceptive marketing practices

Program Managers reserve the right to:

- Disqualify participants
- Deny unpaid rewards
- Withhold payouts pending investigation
- Modify eligibility within approved parameters
- Pause or terminate participation

## Parameter adjustments

Certain program parameters may be adjusted within a governance-approved envelope.

Adjustable parameters include:

- Reward per milestone
- Milestone volume
- Attribution window
- Maximum rewardable volume per wallet
- Affiliate and trader reward split
- Eligibility refinements
- Volume exclusions

Changes outside the approved envelope require a new governance proposal.

## Program term and cap

The original six-month CIP-84 term ended on 2 October 2026. CoW DAO approved an extension under CIP-93 with a **50,000 USDC** incentive cap. The extension runs until its approved budget is spent. Rewards accrued between 2 October and approval count toward the extension cap and are payable in the first batch after implementation. [CIP-93 and its vote](https://snapshot.box/#/s:cow.eth/proposal/0x42e5be5e8ecf47b197bc8419a7b5e58477bf8956543b68561d32528aafc2a9ac)

The program may be paused or terminated in case of abuse, critical issues, or material risk.

## Irreversibility and finality

- Referral codes and links are wallet-bound and permanent.
- Wallet changes are not supported.
- Attribution cannot be reassigned.
- Rewards are calculated according to the program's eligibility rules.
- Decisions regarding abuse and eligibility are final.

## Support

For support requests, please provide:

- Your registered wallet address
- Your referral code, if applicable
- A transaction hash, if applicable

Program updates and support are handled through the CoW Protocol Discord.

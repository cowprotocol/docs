---
toc_max_heading_level: 2
description: "Find answers about referral links, eligibility, qualifying volume, rewards and payouts in the CoW Swap Affiliate Program."
title: "Affiliate program FAQ"
sidebar_label: FAQ
sidebar_position: 2
---

## Overview

### What is the CoW Swap Affiliate Program?

The program rewards affiliates who refer new retail traders when those referred wallets generate qualifying CoW Swap trading volume. The program operates within a governance-approved parameter envelope and hard budget cap. It is not an investment scheme or brokerage arrangement. Rewards are provided solely for marketing and referral services.

### Who can participate?

Eligible affiliates can generate a code tied to their wallet and share it. The program’s jurisdiction and conduct rules apply to participants. Eligible new traders can enter the code or use the referral link. [Affiliate Program Terms](https://cow.fi/legal/affiliate-program-terms)

### How do I apply?

The Affiliate Program is open and permissionless.

To participate, generate your referral link from the CoW Swap interface and start sharing it. There is no approval process required.

You may join our [Discord server](https://discord.gg/cowprotocol) for support, updates, and community discussions. Participation in Discord is optional.

### How long will the program run?

The original six-month term ended on 2 October 2026. The DAO approved an extension with a 50,000 USDC incentive budget, including rewards accrued during the gap. The extension runs until that budget is spent. [CIP-93 and its vote](https://snapshot.box/#/s:cow.eth/proposal/0x42e5be5e8ecf47b197bc8419a7b5e58477bf8956543b68561d32528aafc2a9ac)

## How it works

### How do referral links work?

Affiliates generate unique links or codes. An eligible new wallet must use the code on its first non-integrator trade. Opening the link alone does not bind the wallet.

### Can I change my code/link?

No. Once a code/link is created, it cannot be changed.

### When does a trader become attributed to me?

The first non-integrator trade must carry the referral code. An earlier non-integrator trade without a code makes the wallet ineligible. Later trades with another code do not earn rewards. Low-fee trades can be excluded from reward volume even when the wallet is bound. [Eligibility and binding](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/README.md#L96-L112)

### How long does attribution last?

The default reward window is 90 days from binding. A special code can specify a different window.

### Can one trader be referred by multiple affiliates?

No. The wallet is bound to one code. The code’s time and volume caps limit the rewards attributed to it.

### When do rewards start counting?

Eligible volume accumulates within the code’s reward window. Reaching a milestone triggers a reward.

## Rewards

### How are rewards calculated?

The published accounting queries apply the milestone separately to each side. For an affiliate, qualifying volume is summed across wallets bound to that code, after each wallet’s exclusions and cap. For a trader, only that wallet’s qualifying volume counts. At the standard 250,000 USD milestone, each side earns 10 USDC when its own total reaches the threshold. [Affiliate calculation](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/misc/affiliates.sql#L137-L177) · [Trader calculation](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/misc/traders.sql#L150-L174)

Reward parameters, including milestone thresholds and amounts, may be adjusted within the governance-approved parameter envelope with public disclosure.

### What is a milestone?

A cumulative qualifying volume threshold that, once reached, triggers a reward payout.

### What are the current reward settings?

The production defaults are 20 USDC per 250,000 USD of qualifying volume, split equally between affiliate and trader. Special codes can specify a different reward amount, split, milestone volume, duration and volume cap. [Default settings](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/config/affiliateProgram.const.ts#L61-L70) · [Special codes](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/README.md#L69-L76)

### Who earns rewards?

The default split pays 10 USDC to each. For a special code, use its configured reward and split.

### Is there a maximum reward per wallet?

Yes. The default cap is 50,000,000 USD of qualifying volume per referred wallet. Special codes can have a different cap.

### Can reward parameters change?

Yes, within the governance-approved "Parameter Envelope," with public disclosure and reporting requirements.

## Eligibility

### What qualifies as a "new wallet"?

A "new wallet" is a wallet that has never executed a trade via the CoW Swap UI before activating a referral link. Only these wallets are eligible to be attributed to an affiliate.

If a wallet has already traded via the CoW Swap UI in the past, it will not qualify as a referred trader.

### Do trades on partner integrations affect "new wallet" eligibility?

No. A wallet is still considered "new" if it has not traded directly on CoW Swap, even if it has executed trades via partner integrations that use CoW Protocol in the background.

### Are there jurisdiction restrictions?

Yes. Participation is prohibited if you are located in, or a citizen of, any jurisdiction prohibited by the [CoW Swap Terms](https://cow.fi/legal/cowswap-terms).

### What counts as a qualifying volume?

Volume counted under a defined methodology and subject to exclusions (e.g., low-fee pairs, disallowed categories, suspected wash-trading).

### Are all swaps eligible?

No. Swaps that are economically non-meaningful, below minimum protocol-fee thresholds, or excluded categories (e.g., suspected self-trading, certain stable-stable swaps, farming patterns) may not qualify.

### Is the affiliate program available on all chains?

CoW Swap lists Ethereum, Gnosis Chain, Base, Arbitrum One, Avalanche, Polygon, BNB Chain, Ink, Linea and Plasma in its affiliate configuration. The list governs affiliate support and can include historical chains. Sepolia and Solana are absent. Payouts use Ethereum mainnet. [CoW Swap affiliate configuration](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/config/affiliateProgram.const.ts#L7-L40)

## Payouts & tracking

### How and when are rewards paid?

Rewards are paid in USDC on a weekly basis, typically by Friday. Payouts are distributed via batch transfers, with Ethereum Mainnet as the default payout chain.

### Are payouts transparent?

Yes. Transactions are recorded on a public blockchain and visible to the community.

### Is there a minimum payout threshold?

The published FAQ describes a 10 USDC payment minimum, with smaller balances carried into a later cycle. The accounting export includes positive unpaid balances, including amounts below 10 USDC that can arise with special codes. A positive balance on the dashboard therefore establishes earnings. Check the batch transfer to confirm when they were paid. [Published payout policy](https://github.com/cowprotocol/docs/blob/510b476308b08c50454c6cf5bae0a1f54130d34d/docs/cow-protocol/affiliate-program/faq.md#is-there-a-minimum-payout-threshold) [Payout query](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/misc/payouts.sql#L43-L52)

### Can I change my payout wallet?

No. The payout wallet is fixed and cannot be changed under any circumstances.

### What happens if I lose access to my wallet?

Rewards are distributed on-chain to the registered wallet. If you lose access to your wallet, the program cannot recover previously distributed rewards.

If access is lost before payout, please contact the team immediately. While we may attempt to review the situation, recovery or changes are not guaranteed.

### What if I believe my rewards are incorrect?

1. Share your wallet address, never private keys.
2. Share your referral code.
3. Provide relevant transaction hashes.

Post this in the Affiliate Discord channel so the team can review.

## Volume & rewards nuances

### Is volume counted gross or net of fees?

Volume is counted gross of fees.

### Is volume calculated in USD at time of trade?

Yes. Volume is calculated based on the USD value of swaps at execution time.

### Are partially filled orders counted?

Yes. Only the filled portion of the order counts toward volume.

### Do limit orders count?

Yes. Limit orders are eligible and count toward volume when filled.

### Do cross-chain swaps count?

For a cross-chain swap, the referred wallet’s eligible CoW Swap trade can contribute volume. A destination transfer by itself does not establish eligibility. [Trade attribution and exclusions](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/README.md#L96-L113)

### Are failed or reverted transactions counted?

No. Only successful trades executed on-chain count toward qualifying volume. Failed, reverted, or canceled transactions do not count.

### What if a trade is later canceled?

An unfilled remainder contributes no volume. A later cancellation leaves already executed qualifying fills in the volume calculation.

## Abuse & disqualification

### What counts as self-referral?

Self-referral includes referring a wallet that you directly or indirectly control, or participating in circular referral schemes designed to generate rewards from your own trading activity.

### Can I refer wallets I control?

No. That would classify as "self-referral" and is not allowed.

### What happens if I'm flagged for abuse?

The program reserves the right to:

- Disqualify participants
- Deny unpaid rewards
- Pause payouts
- Restrict or terminate participation

A forum notice may be published in case of material program changes or pauses.

### Will unpaid rewards be clawed back?

If abuse or fraud is suspected, unpaid rewards may be denied.

### Can rewards be retroactively revoked?

Once rewards have been distributed on-chain, they cannot be reversed due to the nature of blockchain transactions.

However, the program reserves the right to disqualify participants and deny any unpaid rewards in cases of fraud, abuse, or violation of the Terms. Future participation and payouts may also be restricted.

## Dashboard and reporting

### Is there an affiliate dashboard?

Yes. You can see the affiliate dashboard here: [swap.cow.fi/#/account/affiliate](https://swap.cow.fi/#/account/affiliate).

### What can I track as an affiliate or trader?

Traders: Go to [swap.cow.fi/#/account/my-rewards](https://swap.cow.fi/#/account/my-rewards) to see your all-time earnings.

Affiliates: Go to [swap.cow.fi/#/account/affiliate](https://swap.cow.fi/#/account/affiliate) to see your referred volume, referred traders, and all-time earnings.

### How often does the rewards data update?

The interface estimates a daily update around 02:00 UTC. The displayed time is approximate, and newly settled trades can take time to appear. [Update-time calculation](https://github.com/cowprotocol/cowswap/blob/8e40027463827666c6241e5ca406ca8ee7aa31b3/apps/cowswap-frontend/src/modules/affiliate/lib/affiliateProgramUtils.ts#L136-L150)

### Where can I see my expected rewards?

Traders: Visit [swap.cow.fi/#/account/my-rewards](https://swap.cow.fi/#/account/my-rewards) to see:

Expected rewards for the next payout cycle  
Past payout amounts

Affiliates: Visit [swap.cow.fi/#/account/affiliate](https://swap.cow.fi/#/account/affiliate) to see:

Expected rewards for the next payout cycle  
Past payout amounts

### Where can I see my payout history?

Payout history will be visible in your account page. All payouts are recorded on-chain.

## Communication & support

### Where will affiliate updates be shared?

All official Affiliate Program updates will be shared in the Affiliate Discord channel.

### Is support available?

If you have questions about:

- Tracking
- Rewards
- Attribution
- Payouts

Please post in the dedicated Affiliate Discord channel.

### How do I request support?

When contacting support, please provide:

- Your wallet address
- The referral code you are using, if relevant
- A transaction hash, if reporting a specific issue

This allows us to locate your referral data and investigate efficiently. Requests without a wallet address may not be reviewed.

### What materials are available to me as an affiliate?

Affiliates can access to a dedicated Discord channel (`#affiliate-program`) where they'll be able to find:

- Brand kit (logos, approved assets)
- Launch assets
- Program updates and parameter changes

Materials are updated periodically.

### Can I run paid ads with my referral link?

Affiliates must comply with the program's conduct rules.

Misleading claims, spam, or "guaranteed income" language are strictly prohibited. Paid advertising may be subject to additional review and compliance requirements depending on jurisdiction and platform rules.

---
title: "Program structure"
description: "See how the Grants Committee assigns roles, makes decisions and manages grant payments through its Safe."
sidebar_position: 4
---

# Program structure

The CoW Grants Program operates under a structured governance framework as defined in [CIP-82](https://snapshot.box/#/s:cow.eth/proposal/0xe84793f122f1c9faa2bb9194faf71567ffd236df616bd60c300eead541f25304), which renewed the program for 2026.

## Committee composition

At the 2026 renewal, the committee had three community members and two core team members. Three signatures sufficed, so the community members could authorize a disbursement together. On 4 March 2026 the Ethereum Grants Safe removed @middleway.eth as an owner and retained the threshold of three. [Committee explanation](https://forum.cow.fi/t/3280/8) · [Owner removal](https://etherscan.io/tx/0x9db1b5decdbd52b8fd010a996434b84a076076478c22df300c937a6247d86e88) · [Safe configuration](https://api.safe.global/tx-service/eth/api/v1/safes/0xCA1F000D520c21C47E6c634DD31b92b91A6338bD/)

- **3 Community Members**:
  - [@mfw78](https://forum.cow.fi/u/mfw78) (Technical Lead)
  - [@Chim9](https://forum.cow.fi/u/chim9) (Grant Steward)
  - [@Sov](https://forum.cow.fi/u/sov) (Grant Steward)

- **1 Core Team Member**:
  - [@Master_CoW](https://forum.cow.fi/u/Master_CoW)

## Committee roles

Each committee member may serve in one or more of these roles:

### Technical lead
- Conducts technical assessments of grant applications
- Manages the technical infrastructure
- Provides technical guidance to stewards and grantees

### Grant steward
- Serves as primary point of contact for assigned grantees
- Monitors and evaluates grant milestones
- Facilitates safe and timely execution of payments
- Consolidates grantee updates for the community

### Grant moderator
- Screens applications and ensures timely reviews
- Monitors communication channels
- Maintains order and transparency in the process

## Safe structure

As updated in January 2026, the Grants Treasury Safe has been migrated to Ethereum Mainnet to simplify accounting and treasury top-ups:

- The Grants Committee Safe ([`eth:0xCA1F000D520c21C47E6c634DD31b92b91A6338bD`](https://app.safe.global/home?safe=eth:0xCA1F000D520c21C47E6c634DD31b92b91A6338bD)) manages grant disbursements
- To improve capital efficiency, funds are released in quarterly increments (25% of the annual allocation)
- The committee maintains the authority to return up to 75% of idle assets to the CoW Treasury
- CoW DAO remains the ultimate beneficial owner (UBO) of the Committee Safe

## Decision making process

1. Grant proposals are submitted on the forum
2. The committee assigns a steward and reviewer
3. Community discussion and feedback takes place
4. The committee votes in the Grants Snapshot space, which counts HERD voting power on Gnosis Chain and has a quorum of three. [Grants space settings](https://hub.snapshot.org/api/spaces/cowgrants.eth)
5. After approval and review of the agreed milestone or payment request, three of the four Ethereum Grants Safe owners must sign the disbursement. [Grant process guide](https://forum.cow.fi/t/grants-committee-for-cow-grantees-process-guide-feb-2025/2830) · [Safe configuration](https://api.safe.global/tx-service/eth/api/v1/safes/0xCA1F000D520c21C47E6c634DD31b92b91A6338bD/)

## Grant lifecycle management

For each approved grant:
- A steward oversees the grant's progress
- A reviewer (internal or external) evaluates technical milestones
- Monthly payout cycles process approved milestone payments
- Grantee Feedback Forms are completed upon project conclusion to drive operational improvements
- Regular updates are shared via the [CoW Grants Hub](https://sovs.notion.site/CoW-Grants-Hub-2a8000c0d59080b18bc3f17b694939b7)

## Communication and resources

- **Forum**: The [Grants Program Forum Section](https://forum.cow.fi/c/cow-grants-program/10) is the primary communication channel
- **Discord**: The [#grants channel](https://discord.com/channels/869166959739170836/1232280402522275850) in the CoW Protocol Discord serves as a secondary communication channel
- **Snapshot**: All formal votes happen on the [Grants Program Snapshot Space](https://snapshot.box/#/s:cowgrants.eth)
- **GitHub**: Grant repositories are hosted on the [CoW DAO Grants](https://github.com/cowdao-grants) organization

For questions about the program structure, please post in the grants section of the forum.

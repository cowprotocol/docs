---
title: "CIP template"
description: "Use the CIP template to structure a draft CoW DAO Improvement Proposal for discussion."
sidebar_position: 2
---

# CIP template

:::note

Use `CIP-draft: title` for the forum discussion. Assign the next consecutive CIP number when moving the proposal to Snapshot. The historical forum template describes oSnap execution. CIP-77 retired that module. The main Safe’s signers execute approved transactions. [Forum template](https://forum.cow.fi/t/cip-0-template/28) · [CIP-77](https://forum.cow.fi/t/cip-77-disabling-osnap-module-due-to-uma-deprecation/3272)

:::

````md
# CIP-Draft: Template

CIP: <to be assigned when moved to phase 2>
title: <CIP title>
author: <a list of the authors name(s) and/or username(s), email(s)>
status: Draft
created: <date created on, in ISO 8601 (yyyy-mm-dd) format>
requires (*optional): <CIP number(s)>
replaces (*optional): <CIP number(s)>


## Simple Summary

If you can't explain it simply, you don't understand it well enough. Provide a
simplified and layman-accessible explanation of the CIP.

## Motivation

The motivation is critical for gathering support within the community. Please
explain how your CIP is intended to advance CoW DAO and / or CoW Protocol, and
how it's aligned with CoW DAO's values.

## Specification

The technical specification should describe the syntax and semantics of any new
feature. The specification should be detailed enough to allow for it to be
reasoned about by participants in the CoW DAO.

## Rationale

The rationale fleshes out the specification by describing what motivated the
design and why particular design decisions were made. It should describe
alternate designs that were considered and related work. The rationale may also
provide evidence of consensus within the community, and should discuss
important objections or concerns raised during discussion.

## Execution

For a proposed DAO transaction, describe what the transaction should do.

### Safe Transaction Data

Include the target, value and calldata when available for review.

```
<payload>
```

### Tenderly Simulation

Link to a simulation if you prepared one.

## Snapshot

Phase 2 Proposal: Add a link to the corresponding CoW DAO Snapshot poll you've
created.
````
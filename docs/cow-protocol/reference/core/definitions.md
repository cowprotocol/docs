---
sidebar_position: 1
title: Glossary
description: "Look up the terms used for intents, orders, surplus and settlement in CoW Protocol."
---

# Glossary

## Intent

A user's desire to swap `sellAmount` of `sellToken` for `buyAmount` of `buyToken`. This is non-prescriptive, and allows for the execution path to be determined by the CoW Protocol. Also known as a discrete order.

## Order

An authorization to trade one asset for another. A sell order fixes the sell side and bounds the buy side. A buy order fixes the buy side and bounds the sell side. Either can allow partial fills. [Order fields](/cow-protocol/reference/core/intents#batch-auction)

## Discrete order

A single order submitted to the CoW Protocol API (i.e. `GPv2Order.Data`)

## Conditional order

An intent by a smart-contract to place `0..n` discrete orders under some programmatic logic. For example, a conditional order may only be valid if the price of an asset reaches a certain level.

## Surplus

The price improvement on a user's limit price.

## Quote deviation

The difference between the quote the user received and the price at which their discrete order was settled.

## Gasless

An order flow where the trader can authorize the trade without submitting the settlement transaction or paying its gas directly. Network fees can still affect the trade amounts. Token approval or other setup can require a transaction. [Approvals](/build/concepts/approvals)

## EBBO

Ethereum Best Bid and Offer. The solver competition’s reference execution from the defined baseline protocols, tokens and routes for an order. [Baseline rules](auctions/competition-rules#base-protocols-and-tokens)

## Internal buffers {#buffers}

A portfolio of tokens that is owned by the CoW Protocol in the settlement contract. They accumulate as the protocol collects fees during its standard operations. The buffers are used by solvers to facilitate trading and their total value is kept low by regular withdrawals.

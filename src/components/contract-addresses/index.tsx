import Link from '@docusaurus/Link';
import React from 'react';
import {defaultFragment, explorerByChain, explorerUrl} from './explorers.mjs';

export {explorerByChain, explorerUrl};
export type ChainName = keyof typeof explorerByChain;

interface ExplorerLinksOptions {
  /**
   * Which string or React component to insert between links.
   * Defaults to the string ", ".
   */
  separator?: React.ReactNode | undefined;
  /**
   * Which parameters to append after the URL. For example, #code points to the
   * contract code.
   * Defaults to #code.
   */
  urlTrailing?: string | undefined,
}
/**
 * Given an array of chains and an address, it returns a component with all the
 * chains separated by a comma. All chain names are links to that chain's
 * explorer for the given address.
 */
export function explorerLinks(chainsParam: ChainName[] | ChainName, address: string, options?: ExplorerLinksOptions): React.ReactNode {
  const chains = asArray(chainsParam);
  const separator = options?.separator ?? ", ";
  const urlTrailing = options?.urlTrailing ?? defaultFragment;
  return chains.reduce(
    (acc, chain) => {
      if (acc.length) {
        acc.push(separator)
      }
      acc.push(<Link to={explorerUrl(chain, address, { urlTrailing })}>{chain}</Link>)
      return acc
    }
    , []);
}

function asArray<T>(arr: T | T[]): T[] {
  return Array.isArray(arr) ? arr : [arr];
}
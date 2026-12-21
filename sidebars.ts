import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

/**
 * Navigation prototype: one sidebar per navbar tab.
 *
 * The sidebars are generated from prototype/structure.mjs, which is the single
 * source of truth for the proposed structure. To change it, edit that file and
 * run `yarn gen:prototype`.
 */

// @ts-check

const sidebars: SidebarsConfig = require('./sidebars.generated.json');

module.exports = sidebars;

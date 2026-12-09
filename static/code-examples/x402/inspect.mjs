// Read-only preview used on the x402 quickstart.
import { pathToFileURL } from "node:url";

export const endpoint = "https://x402.cow.fi/mainnet/api/v1/quote";
export const network = "eip155:8453";
export const asset = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const receiver = "0xaa0a2b5E68351C46474f4CE142A1357e25EedBA9";
const authorizer = "0x0DA62b1f9904AB97be179579A32533210d7ebBA5";
export const quoteRequest = {
  sellToken: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
  buyToken: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  from: "0x0000000000000000000000000000000000000000",
  receiver: "0x0000000000000000000000000000000000000000",
  kind: "sell", sellAmountBeforeFee: "1000000000000000000",
};

function usdcLimit(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (!/^\d+(\.\d{1,6})?$/.test(value)) {
    throw new Error(`Invalid USDC limit: ${name}`);
  }
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
}
export const maxQuote = usdcLimit("MAX_QUOTE_USDC", "0.001");
export const maxDeposit = usdcLimit("MAX_DEPOSIT_USDC", "1");
const maxDelay = Number(process.env.MAX_WITHDRAW_DELAY_HOURS ?? "24") * 3600;
if (maxQuote <= 0n || maxDeposit < maxQuote ||
    !Number.isSafeInteger(maxDelay) || maxDelay <= 0) {
  throw new Error("Check the quote, deposit and withdrawal-delay limits");
}

export function selectOffer(challenge) {
  const option = challenge.x402Version === 2 && challenge.accepts?.find(r =>
    r.scheme === "batch-settlement" && r.network === network &&
    r.asset?.toLowerCase() === asset.toLowerCase() &&
    r.payTo?.toLowerCase() === receiver.toLowerCase() &&
    r.extra?.receiverAuthorizer?.toLowerCase() === authorizer.toLowerCase() &&
    (r.extra.assetTransferMethod ?? "eip3009") === "eip3009" &&
    r.extra.name === "USD Coin" && r.extra.version === "2" &&
    typeof r.amount === "string" && /^\d+$/.test(r.amount) &&
    BigInt(r.amount) > 0n && BigInt(r.amount) <= maxQuote &&
    typeof r.extra.minDeposit === "string" &&
    /^\d+$/.test(r.extra.minDeposit) && BigInt(r.extra.minDeposit) > 0n &&
    BigInt(r.extra.minDeposit) <= maxDeposit &&
    Number.isSafeInteger(r.extra.withdrawDelay) &&
    r.extra.withdrawDelay > 0 && r.extra.withdrawDelay <= maxDelay &&
    Number.isSafeInteger(r.maxTimeoutSeconds) && r.maxTimeoutSeconds > 0);
  if (!option) {
    throw new Error("No matching Base USDC offer within the configured limits");
  }
  return option;
}

export function requestQuote(headers = {}) {
  return fetch(endpoint, {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(quoteRequest),
    signal: AbortSignal.timeout(30_000),
  });
}

export function readChallenge(response) {
  if (response.status === 429) {
    const retry = response.headers.get("retry-after");
    const wait = retry ?? "absent; use bounded backoff";
    throw new Error(`Unsigned request throttled. Retry-After: ${wait}`);
  }
  const header = response.headers.get("PAYMENT-REQUIRED");
  if (response.status !== 402 || !header) {
    throw new Error(`Expected payment challenge, got HTTP ${response.status}`);
  }
  return JSON.parse(Buffer.from(header, "base64").toString("utf8"));
}

const script = process.argv[1];
if (script && import.meta.url === pathToFileURL(script).href) {
  const offer = selectOffer(readChallenge(await requestQuote()));
  const usdc = atomic => {
    const digits = atomic.padStart(7, "0");
    return digits.slice(0, -6) + "." + digits.slice(-6);
  };
  console.table({
    payment: "USDC on Base", receiver: offer.payTo,
    receiverAuthorizer: offer.extra.receiverAuthorizer,
    quoteUSDC: usdc(offer.amount),
    minimumDepositUSDC: usdc(offer.extra.minDeposit),
    withdrawalDelaySeconds: offer.extra.withdrawDelay,
    depositValiditySeconds: offer.maxTimeoutSeconds,
  });
}

import type { TokenUsage } from '../../../../packages/contracts/src/index.ts';

/** USD per 1M tokens (Claude API list prices, 2026-11). Cache writes bill at 1.25× input. */
export const PRICES: Readonly<
  Record<string, { input: number; output: number; cacheRead: number }>
> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

/** Model aliases of agent.md (`model: opus`) price like their current model. */
const ALIASES: Readonly<Record<string, string>> = {
  opus: 'claude-opus-5-5',
  sonnet: 'claude-sonnet-5-5',
  haiku: 'claude-haiku-5-5',
};

/** Prices are per million tokens. */
const TOKENS_PER_PRICE_UNIT = 1_000_000;
/** Writing the prompt cache costs a quarter more than plain input. */
const CACHE_WRITE_PREMIUM = 1.25;
/** Costs are kept to a hundredth of a cent. */
const CENT_FRACTIONS = 10_000;

export function computeCostUsd(model: string, usage: TokenUsage): number {
  const price = PRICES[ALIASES[model] ?? model];
  if (!price) return 0;
  const usd =
    (usage.input * price.input +
      usage.cacheWrite * price.input * CACHE_WRITE_PREMIUM +
      usage.cacheRead * price.cacheRead +
      usage.output * price.output) /
    TOKENS_PER_PRICE_UNIT;
  return Math.round(usd * CENT_FRACTIONS) / CENT_FRACTIONS;
}

export const ZERO_USAGE: TokenUsage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

export function addUsage(total: TokenUsage, added: TokenUsage): TokenUsage {
  return {
    input: total.input + added.input,
    output: total.output + added.output,
    cacheRead: total.cacheRead + added.cacheRead,
    cacheWrite: total.cacheWrite + added.cacheWrite,
  };
}

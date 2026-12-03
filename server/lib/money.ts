export const CENT = 100;

export type AssetDef = {
  asset: string;
  name: string;
  network: string;
  networkLabel: string;
  decimals: number;
  addressKind: 'btc-testnet' | 'tron' | 'solana';
  symbol: string;
  quoteSymbol: string;
  testOnly: boolean;
};

export const DEPOSIT_ASSETS: AssetDef[] = [
  {
    asset: 'BTC',
    name: 'Bitcoin',
    network: 'btc-testnet',
    networkLabel: 'Bitcoin testnet',
    decimals: 8,
    addressKind: 'btc-testnet',
    symbol: 'BTC',
    quoteSymbol: 'BTC',
    testOnly: true,
  },
  {
    asset: 'USDT',
    name: 'Tether USD',
    network: 'tron-nile',
    networkLabel: 'TRON Nile testnet (TRC-20)',
    decimals: 6,
    addressKind: 'tron',
    symbol: 'USDT',
    quoteSymbol: 'USDT',
    testOnly: true,
  },
  {
    asset: 'SOL',
    name: 'Solana',
    network: 'solana-devnet',
    networkLabel: 'Solana devnet',
    decimals: 9,
    addressKind: 'solana',
    symbol: 'SOL',
    quoteSymbol: 'SOL',
    testOnly: true,
  },
];

export const WITHDRAWAL_ASSET = {
  asset: 'USDT',
  network: 'tron-nile',
  networkLabel: 'TRON Nile testnet (TRC-20)',
  feeCents: 100,
  minCents: 2000,
  maxCents: 500000,
};

export function centsToUsd(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function usdToCents(input: string | number): number {
  const value = typeof input === 'number' ? input : Number(String(input).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(value)) throw new Error('Invalid USD amount');
  return Math.round(value * 100);
}

/** Parse a decimal crypto string into its smallest unit without floating point drift. */
export function toAtomic(amount: string, decimals: number): bigint {
  const trimmed = String(amount).trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) throw new Error('Invalid crypto amount');
  const [whole, frac = ''] = trimmed.split('.');
  if (frac.length > decimals) throw new Error(`Amount has more than ${decimals} decimal places`);
  return BigInt(whole + frac.padEnd(decimals, '0'));
}

export function fromAtomic(atomic: bigint | string, decimals: number): string {
  const value = BigInt(atomic).toString().padStart(decimals + 1, '0');
  const whole = value.slice(0, value.length - decimals);
  const frac = value.slice(value.length - decimals).replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole;
}

/** USD value of a crypto amount using a decimal price string, rounded once to cents. */
export function cryptoToCents(amount: string, decimals: number, priceUsd: string): number {
  const atomic = toAtomic(amount, decimals);
  const priceScaled = toAtomic(priceUsd, 8);
  const numerator = atomic * priceScaled;
  const denominator = 10n ** BigInt(decimals + 8 - 2);
  const cents = Number(numerator / denominator + (numerator % denominator >= denominator / 2n ? 1n : 0n));
  return cents;
}

export function cryptoAmountForCents(cents: number, decimals: number, priceUsd: string): string {
  const priceScaled = toAtomic(priceUsd, 8);
  if (priceScaled === 0n) throw new Error('Price unavailable');
  const atomic = (BigInt(cents) * 10n ** BigInt(decimals + 8 - 2)) / priceScaled;
  return fromAtomic(atomic, decimals);
}

/** Plan minimum ladder: 500 * 1.119^(n-1), rounded once to cents. */
export function planMinimumCents(index: number): number {
  const usd = 500 * Math.pow(1.119, index - 1);
  return Math.round(usd * 100);
}

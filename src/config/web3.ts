import { createConfig, http, createStorage } from 'wagmi';
import { bsc } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

const projectId = 'c4f79cc821aa6c9c7e0caaef0dbec1f6';

// Token contracts on BSC
export const USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955' as `0x${string}`;
export const BUSD_CONTRACT = '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56' as `0x${string}`;
export const DAI_CONTRACT = '0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3' as `0x${string}`;
export const USDC_CONTRACT = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d' as `0x${string}`;
export const ETH_CONTRACT = '0x2170Ed0880ac9A755fd29B2688956BD959F933F8' as `0x${string}`;
export const DEPOSIT_ADDRESS = '0xf10611c621Ecd32Ed5207f6f160cACe55C953692' as `0x${string}`;

// Supported tokens configuration
export const SUPPORTED_TOKENS = [
  { 
    id: 'bnb', 
    name: 'BNB', 
    symbol: 'BNB', 
    decimals: 18, 
    isNative: true, 
    icon: '🟡',
    contract: null 
  },
  { 
    id: 'usdt', 
    name: 'USDT', 
    symbol: 'USDT', 
    decimals: 18, 
    isNative: false, 
    icon: '💵',
    contract: USDT_CONTRACT 
  },
  { 
    id: 'usdc', 
    name: 'USD Coin', 
    symbol: 'USDC', 
    decimals: 18, 
    isNative: false, 
    icon: '🔵',
    contract: USDC_CONTRACT 
  },
  { 
    id: 'busd', 
    name: 'BUSD', 
    symbol: 'BUSD', 
    decimals: 18, 
    isNative: false, 
    icon: '💛',
    contract: BUSD_CONTRACT 
  },
  { 
    id: 'dai', 
    name: 'DAI', 
    symbol: 'DAI', 
    decimals: 18, 
    isNative: false, 
    icon: '🟠',
    contract: DAI_CONTRACT 
  },
  { 
    id: 'eth', 
    name: 'Ethereum', 
    symbol: 'ETH', 
    decimals: 18, 
    isNative: false, 
    icon: '💎',
    contract: ETH_CONTRACT 
  },
] as const;

export type TokenId = typeof SUPPORTED_TOKENS[number]['id'];

// ERC20 ABI for transfer
export const ERC20_ABI = [
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'value', type: 'uint256' }
    ],
    outputs: [{ name: '', type: 'bool' }]
  },
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }]
  },
  {
    name: 'decimals',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }]
  },
  {
    name: 'symbol',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }]
  }
] as const;

export const wagmiConfig = createConfig({
  chains: [bsc],
  connectors: [
    injected({ shimDisconnect: true }),
    walletConnect({ 
      projectId,
      showQrModal: true,
      metadata: {
        name: 'Vortek Finance',
        description: 'Deposit & withdraw via Web3 wallet',
        url: typeof window !== 'undefined' ? window.location.origin : '',
        icons: ['https://avatars.githubusercontent.com/u/37784886']
      }
    }),
  ],
  storage: createStorage({ storage: localStorage }),
  transports: {
    [bsc.id]: http('https://bsc-dataseed1.binance.org'),
  },
});

// Wallet display info with detection
export const supportedWallets = [
  { id: 'metamask', name: 'MetaMask', icon: '🦊', detectKey: 'isMetaMask' },
  { id: 'trustwallet', name: 'Trust Wallet', icon: '🛡️', detectKey: 'isTrust' },
  { id: 'phantom', name: 'Phantom', icon: '👻', detectKey: 'isPhantom' },
  { id: 'exodus', name: 'Exodus', icon: '🚀', detectKey: 'isExodus' },
  { id: 'coinbase', name: 'Coinbase', icon: '🔵', detectKey: 'isCoinbaseWallet' },
  { id: 'okx', name: 'OKX Wallet', icon: '⚡', detectKey: 'isOkxWallet' },
];

// Detect installed wallets
export function detectInstalledWallets(): string[] {
  if (typeof window === 'undefined') return [];
  
  const win = window as any;
  if (!win.ethereum) return [];
  
  const installed: string[] = [];
  const ethereum = win.ethereum;
  
  const providers = ethereum.providers || [ethereum];
  
  for (const provider of providers) {
    if (provider.isMetaMask) installed.push('metamask');
    if (provider.isTrust || provider.isTrustWallet) installed.push('trustwallet');
    if (provider.isPhantom) installed.push('phantom');
    if (provider.isExodus) installed.push('exodus');
    if (provider.isCoinbaseWallet) installed.push('coinbase');
    if (provider.isOkxWallet) installed.push('okx');
  }
  
  if (win.phantom?.ethereum) installed.push('phantom');
  if (win.exodus) installed.push('exodus');
  if (win.okxwallet) installed.push('okx');
  
  return [...new Set(installed)];
}

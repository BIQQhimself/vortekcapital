import { createConfig, http, createStorage } from 'wagmi';
import { bsc } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

// WalletConnect Project ID - You can get one at https://cloud.walletconnect.com
const projectId = 'c4f79cc821aa6c9c7e0caaef0dbec1f6';

// USDT BEP20 Contract on BSC
export const USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955' as `0x${string}`;
export const DEPOSIT_ADDRESS = '0xf10611c621Ecd32Ed5207f6f160cACe55C953692' as `0x${string}`;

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
    walletConnect({ 
      projectId,
      showQrModal: true,
      metadata: {
        name: 'Vortek Finance',
        description: 'Deposit funds via Web3 wallet',
        url: typeof window !== 'undefined' ? window.location.origin : '',
        icons: ['https://avatars.githubusercontent.com/u/37784886']
      }
    }),
    injected({ shimDisconnect: true }),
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
  
  // Check for multiple providers (EIP-1193)
  const providers = ethereum.providers || [ethereum];
  
  for (const provider of providers) {
    if (provider.isMetaMask) installed.push('metamask');
    if (provider.isTrust || provider.isTrustWallet) installed.push('trustwallet');
    if (provider.isPhantom) installed.push('phantom');
    if (provider.isExodus) installed.push('exodus');
    if (provider.isCoinbaseWallet) installed.push('coinbase');
    if (provider.isOkxWallet) installed.push('okx');
  }
  
  // Also check window level for some wallets
  if (win.phantom?.ethereum) installed.push('phantom');
  if (win.exodus) installed.push('exodus');
  if (win.okxwallet) installed.push('okx');
  
  return [...new Set(installed)];
}

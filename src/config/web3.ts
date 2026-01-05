import { createConfig, http } from 'wagmi';
import { bsc } from 'wagmi/chains';
import { injected, walletConnect } from 'wagmi/connectors';

// WalletConnect Project ID - You can get one at https://cloud.walletconnect.com
const projectId = 'c4f79cc821aa6c9c7e0caaef0dbec1f6';

export const wagmiConfig = createConfig({
  chains: [bsc],
  connectors: [
    walletConnect({ 
      projectId,
      showQrModal: true,
      metadata: {
        name: 'Vortek Finance',
        description: 'Deposit funds via Web3 wallet',
        url: window.location.origin,
        icons: ['https://avatars.githubusercontent.com/u/37784886']
      }
    }),
    injected({ shimDisconnect: true }),
  ],
  transports: {
    [bsc.id]: http(),
  },
});

// Wallet display info
export const supportedWallets = [
  { id: 'metamask', name: 'MetaMask', icon: '🦊' },
  { id: 'trustwallet', name: 'Trust Wallet', icon: '🛡️' },
  { id: 'phantom', name: 'Phantom', icon: '👻' },
  { id: 'exodus', name: 'Exodus', icon: '🚀' },
];

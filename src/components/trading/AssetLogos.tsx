import React from 'react';

// SVG logos for popular trading assets
export const AssetLogo = ({ symbol, className = "w-8 h-8" }: { symbol: string; className?: string }) => {
  const logos: Record<string, JSX.Element> = {
    // Forex pairs
    'EUR/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-yellow-500 flex items-center justify-center text-white font-bold text-xs`}>
        €$
      </div>
    ),
    'GBP/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-600 to-green-500 flex items-center justify-center text-white font-bold text-xs`}>
        £$
      </div>
    ),
    'USD/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-500 to-white flex items-center justify-center text-red-600 font-bold text-xs border border-red-200`}>
        ¥
      </div>
    ),
    'AUD/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-yellow-400 flex items-center justify-center text-white font-bold text-xs`}>
        A$
      </div>
    ),
    'USD/CAD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-600 to-white flex items-center justify-center text-red-600 font-bold text-xs border border-red-200`}>
        C$
      </div>
    ),
    'EUR/GBP': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white font-bold text-xs`}>
        €£
      </div>
    ),
    'USD/CHF': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-600 to-white flex items-center justify-center text-red-600 font-bold text-xs border border-red-200`}>
        CHF
      </div>
    ),
    'NZD/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-black to-white flex items-center justify-center text-black font-bold text-xs border border-gray-300`}>
        NZ
      </div>
    ),
    'EUR/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        €¥
      </div>
    ),
    'GBP/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-600 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        £¥
      </div>
    ),
    'AUD/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        A¥
      </div>
    ),
    'EUR/CHF': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        €F
      </div>
    ),
    'GBP/CHF': (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-600 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        £F
      </div>
    ),
    'CAD/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-500 via-white to-red-500 flex items-center justify-center text-red-600 font-bold text-xs border`}>
        C¥
      </div>
    ),
    'CHF/JPY': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-600 to-red-400 flex items-center justify-center text-white font-bold text-xs`}>
        F¥
      </div>
    ),
    
    // Cryptocurrencies
    'BTC/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-orange-500 to-yellow-500 flex items-center justify-center`}>
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c1.77-.45 2.34-1.94 2.2-3.11-.16-1.28-1.17-2.07-2.88-2.1V4.5h-1.22v1.43h-.94V4.5H8.25v1.5h1.55v8h-1.55v1.5h1.22v1.43h.94V15.5h.94v1.43h1.22v-1.43h.19c1.74-.02 3.06-.81 3.18-2.36.09-1.11-.45-1.94-1.38-2.21zM9.8 7.23h1.32c.69 0 1.24.24 1.22.81-.02.5-.43.85-1.19.85H9.8V7.23zm2.44 5.97H9.8v-1.85h2.17c.84 0 1.36.36 1.36 1.01.01.68-.51 1.02-1.09.84z"/>
        </svg>
      </div>
    ),
    'ETH/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center`}>
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
          <path d="M12 1.5l-6.5 11L12 16l6.5-3.5L12 1.5zm0 15l-6.5-3.5L12 22.5l6.5-9.5L12 16.5z"/>
        </svg>
      </div>
    ),
    'XRP/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-800 to-gray-600 flex items-center justify-center text-white font-bold text-xs`}>
        XRP
      </div>
    ),
    'LTC/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center text-white font-bold text-xs`}>
        Ł
      </div>
    ),
    'ADA/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-xs`}>
        ₳
      </div>
    ),
    'DOT/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-pink-500 to-pink-700 flex items-center justify-center text-white font-bold text-xs`}>
        DOT
      </div>
    ),
    'DOGE/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center text-white font-bold text-xs`}>
        Ð
      </div>
    ),
    'SOL/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-blue-500 flex items-center justify-center text-white font-bold text-xs`}>
        SOL
      </div>
    ),
    'AVAX/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center text-white font-bold text-xs`}>
        AVAX
      </div>
    ),
    'MATIC/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center text-white font-bold text-xs`}>
        MATIC
      </div>
    ),
    'LINK/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-xs`}>
        LINK
      </div>
    ),
    'UNI/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-pink-400 to-pink-600 flex items-center justify-center text-white font-bold text-xs`}>
        UNI
      </div>
    ),
    'ATOM/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white font-bold text-xs`}>
        ATOM
      </div>
    ),
    'XLM/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center text-white font-bold text-xs`}>
        XLM
      </div>
    ),
    'ALGO/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-800 to-black flex items-center justify-center text-white font-bold text-xs`}>
        ALGO
      </div>
    ),
    'NEAR/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-green-500 to-black flex items-center justify-center text-white font-bold text-xs`}>
        NEAR
      </div>
    ),
    'FTM/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs`}>
        FTM
      </div>
    ),
    'SAND/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-cyan-400 to-cyan-600 flex items-center justify-center text-white font-bold text-xs`}>
        SAND
      </div>
    ),
    'MANA/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-400 to-red-600 flex items-center justify-center text-white font-bold text-xs`}>
        MANA
      </div>
    ),
    'APE/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-xs`}>
        APE
      </div>
    ),
    'SHIB/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center text-white font-bold text-xs`}>
        SHIB
      </div>
    ),
    'TRX/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center text-white font-bold text-xs`}>
        TRX
      </div>
    ),
    'EOS/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-600 to-black flex items-center justify-center text-white font-bold text-xs`}>
        EOS
      </div>
    ),
    'XMR/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center text-white font-bold text-xs`}>
        XMR
      </div>
    ),
    'ZEC/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-yellow-500 to-yellow-700 flex items-center justify-center text-white font-bold text-xs`}>
        ZEC
      </div>
    ),
    
    // Commodities
    'XAU/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center text-yellow-900 font-bold text-xs`}>
        AU
      </div>
    ),
    'XAG/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-300 to-gray-500 flex items-center justify-center text-gray-800 font-bold text-xs`}>
        AG
      </div>
    ),
    'XPT/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-200 to-gray-400 flex items-center justify-center text-gray-800 font-bold text-xs`}>
        PT
      </div>
    ),
    'OIL/USD': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-800 to-black flex items-center justify-center text-white font-bold text-xs`}>
        OIL
      </div>
    ),
    'NAT.GAS': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-300 to-blue-500 flex items-center justify-center text-white font-bold text-xs`}>
        GAS
      </div>
    ),
    
    // Stocks
    'AAPL': (
      <div className={`${className} rounded-full bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center text-white font-bold text-xs`}>
        AAPL
      </div>
    ),
    'GOOGL': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 via-red-500 to-yellow-500 flex items-center justify-center text-white font-bold text-xs`}>
        G
      </div>
    ),
    'MSFT': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-xs`}>
        MSFT
      </div>
    ),
    'AMZN': (
      <div className={`${className} rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-bold text-xs`}>
        AMZN
      </div>
    ),
    'TSLA': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center text-white font-bold text-xs`}>
        TSLA
      </div>
    ),
    'META': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-xs`}>
        META
      </div>
    ),
    'NVDA': (
      <div className={`${className} rounded-full bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center text-white font-bold text-xs`}>
        NVDA
      </div>
    ),
    'NFLX': (
      <div className={`${className} rounded-full bg-gradient-to-br from-red-600 to-black flex items-center justify-center text-white font-bold text-xs`}>
        N
      </div>
    ),
    
    // Indices
    'US500': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-600 to-red-600 flex items-center justify-center text-white font-bold text-xs`}>
        S&P
      </div>
    ),
    'US100': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-xs`}>
        NDX
      </div>
    ),
    'US30': (
      <div className={`${className} rounded-full bg-gradient-to-br from-blue-700 to-blue-900 flex items-center justify-center text-white font-bold text-xs`}>
        DJI
      </div>
    ),
  };

  return logos[symbol] || (
    <div className={`${className} rounded-full bg-gradient-to-br from-primary/50 to-primary flex items-center justify-center text-primary-foreground font-bold text-xs`}>
      {symbol.slice(0, 2)}
    </div>
  );
};

// Asset categories for organization
export const ASSET_CATEGORIES = {
  forex: 'Forex',
  crypto: 'Crypto', 
  commodities: 'Commodities',
  stocks: 'Stocks',
  indices: 'Indices'
} as const;

import { useState, useEffect, useCallback, useRef } from 'react';
import { usePushNotifications } from './usePushNotifications';
import { useNotificationSound } from './useNotificationSound';

interface PriceAlert {
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  threshold: number;
  triggered: boolean;
}

interface PriceData {
  symbol: string;
  price: number;
  previousPrice?: number;
}

export function usePriceAlerts() {
  const { requestPermission, sendNotification } = usePushNotifications();
  const { playPriceAlertSound } = useNotificationSound();
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const previousPricesRef = useRef<Record<string, number>>({});
  const significantChangeThreshold = 0.5; // 0.5% change triggers alert

  // Request permission on mount
  useEffect(() => {
    requestPermission().then(granted => {
      setPermissionGranted(granted);
    });
  }, [requestPermission]);

  // Check for significant price changes
  const checkPriceChange = useCallback((symbol: string, currentPrice: number) => {
    const previousPrice = previousPricesRef.current[symbol];
    
    if (previousPrice) {
      const percentChange = ((currentPrice - previousPrice) / previousPrice) * 100;
      
      if (Math.abs(percentChange) >= significantChangeThreshold) {
        const direction = percentChange > 0 ? '📈' : '📉';
        const formattedChange = percentChange > 0 ? `+${percentChange.toFixed(2)}%` : `${percentChange.toFixed(2)}%`;
        
        // Play audio alert
        playPriceAlertSound();
        
        sendNotification(
          `${direction} ${symbol} Price Alert`,
          {
            body: `${symbol} moved ${formattedChange} to ${currentPrice.toFixed(4)}`,
            tag: `price-alert-${symbol}`,
          }
        );
      }
    }
    
    previousPricesRef.current[symbol] = currentPrice;
  }, [sendNotification, playPriceAlertSound, significantChangeThreshold]);

  // Add custom alert
  const addAlert = useCallback((symbol: string, targetPrice: number, condition: 'above' | 'below') => {
    setAlerts(prev => [...prev, { 
      symbol, 
      targetPrice, 
      condition, 
      threshold: 0, 
      triggered: false 
    }]);
  }, []);

  // Remove alert
  const removeAlert = useCallback((index: number) => {
    setAlerts(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Check custom alerts
  const checkCustomAlerts = useCallback((symbol: string, currentPrice: number) => {
    setAlerts(prev => prev.map(alert => {
      if (alert.symbol === symbol && !alert.triggered) {
        const shouldTrigger = 
          (alert.condition === 'above' && currentPrice >= alert.targetPrice) ||
          (alert.condition === 'below' && currentPrice <= alert.targetPrice);
        
        if (shouldTrigger) {
          // Play audio alert
          playPriceAlertSound();
          
          sendNotification(
            `🎯 ${symbol} Target Reached!`,
            {
              body: `${symbol} is now ${alert.condition} ${alert.targetPrice.toFixed(4)} at ${currentPrice.toFixed(4)}`,
              tag: `custom-alert-${symbol}`,
            }
          );
          return { ...alert, triggered: true };
        }
      }
      return alert;
    }));
  }, [sendNotification, playPriceAlertSound]);

  // Process price update
  const processPriceUpdate = useCallback((priceData: PriceData) => {
    checkPriceChange(priceData.symbol, priceData.price);
    checkCustomAlerts(priceData.symbol, priceData.price);
  }, [checkPriceChange, checkCustomAlerts]);

  return {
    alerts,
    addAlert,
    removeAlert,
    processPriceUpdate,
    permissionGranted,
    requestPermission
  };
}

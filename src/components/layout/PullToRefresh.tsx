import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const { pullDistance, isRefreshing, progress, shouldRefresh } = usePullToRefresh({
    onRefresh,
    threshold: 80,
    maxPull: 120,
  });

  return (
    <div className="relative min-h-screen">
      {/* Pull indicator */}
      <div 
        className="fixed left-1/2 -translate-x-1/2 z-50 transition-all duration-200 pointer-events-none"
        style={{ 
          top: Math.max(pullDistance - 40, -40),
          opacity: pullDistance > 10 ? 1 : 0,
        }}
      >
        <div 
          className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-300 ${
            shouldRefresh || isRefreshing 
              ? 'bg-primary/20 border border-primary/50 shadow-lg shadow-primary/20' 
              : 'bg-secondary/80 border border-border'
          }`}
        >
          <RefreshCw 
            className={`h-5 w-5 transition-all duration-300 ${
              isRefreshing 
                ? 'animate-spin text-primary' 
                : shouldRefresh 
                  ? 'text-primary' 
                  : 'text-muted-foreground'
            }`}
            style={{ 
              transform: `rotate(${progress * 360}deg)`,
            }}
          />
        </div>
        {shouldRefresh && !isRefreshing && (
          <p className="text-xs text-center text-primary mt-1 whitespace-nowrap">
            Release to refresh
          </p>
        )}
        {isRefreshing && (
          <p className="text-xs text-center text-primary mt-1 whitespace-nowrap">
            Refreshing...
          </p>
        )}
      </div>

      {/* Content with pull transform */}
      <div 
        style={{ 
          transform: `translateY(${pullDistance > 0 ? pullDistance * 0.3 : 0}px)`,
          transition: pullDistance === 0 ? 'transform 0.3s ease' : 'none',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function ScrollingBanner() {
  return (
    <div className="fixed top-0 left-0 right-0 lg:left-64 h-12 bg-card border-b border-border overflow-hidden z-30">
      <div className="h-full flex items-center">
        <div className="scrolling-banner whitespace-nowrap">
          <span className="text-sm font-medium text-muted-foreground mx-8">
            🌟 Welcome to Corvex — your trusted partner in smart trading and investment.
          </span>
          <span className="text-sm font-medium text-primary mx-8">
            💰 Trade smarter with real-time market data and advanced analytics.
          </span>
          <span className="text-sm font-medium text-muted-foreground mx-8">
            🚀 Join thousands of successful traders worldwide.
          </span>
        </div>
      </div>
    </div>
  );
}

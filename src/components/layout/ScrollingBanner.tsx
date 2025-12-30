export function ScrollingBanner() {
  return (
    <div className="fixed top-0 left-0 right-0 lg:left-64 h-12 bg-card border-b border-border overflow-hidden z-30">
      <div className="h-full flex items-center">
        <div className="scrolling-banner whitespace-nowrap">
          <span className="text-sm font-medium text-muted-foreground mx-8">
            🌟 Thank you to all our valued investors and partners for trusting ELEMENTRAPO FINANCIALS SOLUTIONS Inc. Your confidence in us drives our commitment to excellence. 
          </span>
          <span className="text-sm font-medium text-primary mx-8">
            💰 Together, we build wealth and create opportunities for financial growth.
          </span>
          <span className="text-sm font-medium text-muted-foreground mx-8">
            🚀 Join thousands of satisfied investors worldwide. Your financial success is our mission.
          </span>
        </div>
      </div>
    </div>
  );
}

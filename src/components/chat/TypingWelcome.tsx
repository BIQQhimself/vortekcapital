import { useState, useEffect } from 'react';
import { MessageCircle } from 'lucide-react';

interface TypingWelcomeProps {
  onComplete?: () => void;
}

export function TypingWelcome({ onComplete }: TypingWelcomeProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [showSubtext, setShowSubtext] = useState(false);
  const [showReminder, setShowReminder] = useState(false);
  
  const welcomeText = "👋 Hello! How can we help you today?";
  const subText = "Our support team is here to assist you with any questions about your investments, deposits, or account.";
  const reminderText = "⚠️ Important: This is our ONLY official support channel. We do not have WhatsApp, Telegram, or any other customer care platforms.";

  useEffect(() => {
    let index = 0;
    const typingInterval = setInterval(() => {
      if (index <= welcomeText.length) {
        setDisplayedText(welcomeText.slice(0, index));
        index++;
      } else {
        clearInterval(typingInterval);
        setTimeout(() => setShowSubtext(true), 300);
        setTimeout(() => {
          setShowReminder(true);
          onComplete?.();
        }, 600);
      }
    }, 50);

    return () => clearInterval(typingInterval);
  }, [onComplete]);

  return (
    <div className="text-center text-muted-foreground text-sm py-6 space-y-3">
      <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50 text-primary" />
      
      <p className="font-medium text-foreground min-h-[1.5rem]">
        {displayedText}
        <span className="animate-pulse">|</span>
      </p>
      
      <p 
        className={`text-xs transition-all duration-500 ${
          showSubtext ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {subText}
      </p>
      
      <div 
        className={`mt-4 p-3 bg-warning/10 border border-warning/30 rounded-lg transition-all duration-500 ${
          showReminder ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <p className="text-xs text-warning font-medium">
          {reminderText}
        </p>
      </div>
    </div>
  );
}

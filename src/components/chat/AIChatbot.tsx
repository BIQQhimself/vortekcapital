import { Bot } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function AIChatbot() {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate('/ai-chat')}
      className="fixed top-3 right-14 z-50 w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
      aria-label="Open AI Assistant"
    >
      <Bot className="h-5 w-5" />
    </button>
  );
}

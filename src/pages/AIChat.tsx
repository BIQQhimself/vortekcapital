import { useState, useRef, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Send, Loader2, Sparkles, ArrowLeft, Trash2, Volume2, Square } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import ReactMarkdown from 'react-markdown';

interface Msg {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/vortek-ai-chat`;

async function streamChat({
  messages,
  userContext,
  onDelta,
  onDone,
  onError,
}: {
  messages: Msg[];
  userContext: any;
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}) {
  try {
    const resp = await fetch(CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        userContext,
      }),
    });

    if (resp.status === 429) { onError("I'm getting a lot of requests right now. Please try again in a moment."); return; }
    if (resp.status === 402) { onError("Service is temporarily unavailable. Please try again later."); return; }
    if (!resp.ok || !resp.body) { onError("Something went wrong. Please try again."); return; }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = '';
    let streamDone = false;

    while (!streamDone) {
      const { done, value } = await reader.read();
      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });
      let newlineIndex: number;
      while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.startsWith(':') || line.trim() === '') continue;
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') { streamDone = true; break; }
        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) onDelta(content);
        } catch {
          textBuffer = line + '\n' + textBuffer;
          break;
        }
      }
    }

    if (textBuffer.trim()) {
      for (let raw of textBuffer.split('\n')) {
        if (!raw) continue;
        if (raw.endsWith('\r')) raw = raw.slice(0, -1);
        if (raw.startsWith(':') || raw.trim() === '') continue;
        if (!raw.startsWith('data: ')) continue;
        const jsonStr = raw.slice(6).trim();
        if (jsonStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) onDelta(content);
        } catch { /* ignore */ }
      }
    }
    onDone();
  } catch {
    onError("Connection error. Please check your internet and try again.");
  }
}

export default function AIChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [userContext, setUserContext] = useState<any>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const stripMarkdown = (md: string) =>
    md
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[#>*_~]/g, '')
      .replace(/\n{2,}/g, '. ')
      .trim();

  const speakMessage = (content: string, index: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast({ title: 'Audio not supported', description: 'Your browser does not support speech.', variant: 'destructive' });
      return;
    }
    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(stripMarkdown(content));
    utter.rate = 1;
    utter.pitch = 1;
    utter.volume = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(v => /en[-_](US|GB)/i.test(v.lang) && /natural|neural|google|samantha/i.test(v.name)) ||
      voices.find(v => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    utter.onend = () => setSpeakingIndex(null);
    utter.onerror = () => setSpeakingIndex(null);
    setSpeakingIndex(index);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => () => { if (typeof window !== 'undefined') window.speechSynthesis?.cancel(); }, []);

  // Load conversation history and user context
  useEffect(() => {
    if (!user) return;

    const loadData = async () => {
      setIsLoadingHistory(true);

      // Load chat history
      const { data: history } = await supabase
        .from('ai_chat_messages')
        .select('role, content')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(100);

      if (history && history.length > 0) {
        setMessages(history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })));
      }

      // Load user context data
      const [investmentsRes, transactionsRes] = await Promise.all([
        supabase
          .from('user_investments')
          .select('amount, total_earned, end_date, plan_id, investment_plans(name)')
          .eq('user_id', user.id)
          .eq('is_active', true),
        supabase
          .from('transactions')
          .select('type, amount, status, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

      setUserContext({
        fullName: profile?.full_name,
        email: profile?.email,
        balance: profile?.balance,
        investmentReturns: profile?.investment_returns,
        referralCode: profile?.referral_code,
        activeInvestments: investmentsRes.data?.map((inv: any) => ({
          planName: inv.investment_plans?.name || 'Investment',
          amount: inv.amount,
          totalEarned: inv.total_earned,
          endDate: new Date(inv.end_date).toLocaleDateString(),
        })) || [],
        recentTransactions: transactionsRes.data?.map(tx => ({
          type: tx.type,
          amount: tx.amount,
          status: tx.status,
          date: new Date(tx.created_at!).toLocaleDateString(),
        })) || [],
      });

      setIsLoadingHistory(false);
    };

    loadData();
  }, [user, profile]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const saveMessage = async (role: 'user' | 'assistant', content: string) => {
    if (!user) return;
    await supabase.from('ai_chat_messages').insert({
      user_id: user.id,
      role,
      content,
    });
  };

  const clearHistory = async () => {
    if (!user) return;
    await supabase.from('ai_chat_messages').delete().eq('user_id', user.id);
    setMessages([]);
    toast({ title: 'Chat cleared' });
  };

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMsg: Msg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    // Save user message
    saveMessage('user', text);

    let assistantSoFar = '';
    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant') {
          return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantSoFar } : m);
        }
        return [...prev, { role: 'assistant', content: assistantSoFar }];
      });
    };

    await streamChat({
      messages: [...messages, userMsg],
      userContext,
      onDelta: upsertAssistant,
      onDone: () => {
        setIsLoading(false);
        // Save assistant message after streaming completes
        if (assistantSoFar) saveMessage('assistant', assistantSoFar);
      },
      onError: (err) => {
        setMessages(prev => [...prev, { role: 'assistant', content: err }]);
        setIsLoading(false);
      },
    });
  }, [input, isLoading, messages, userContext]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send();
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">VORTEK AI</h1>
            <p className="text-xs text-muted-foreground">Your personal crypto assistant</p>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto" onClick={clearHistory} title="Clear chat history">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {/* Messages */}
        <div className="flex-1 min-h-0 py-4 overflow-y-auto" ref={scrollRef}>
          {isLoadingHistory ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-12 space-y-4">
              <Sparkles className="h-12 w-12 mx-auto text-primary/50" />
              <h2 className="text-lg font-semibold text-foreground">Welcome to VORTEK AI</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                I'm your personal crypto assistant. I can help with prices, trading strategies, your portfolio, and more!
              </p>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                {['Bitcoin price?', 'My portfolio', 'Trading tips', 'Investment plans'].map(q => (
                  <button
                    key={q}
                    onClick={() => setInput(q)}
                    className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-foreground'
                  }`}>
                    {msg.role === 'assistant' ? (
                      <>
                        <div className="prose prose-sm dark:prose-invert max-w-none [&>p]:mb-1 [&>ul]:mb-1 [&>ol]:mb-1 [&>p:last-child]:mb-0">
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                        {msg.content && (
                          <button
                            type="button"
                            onClick={() => speakMessage(msg.content, i)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-accent transition-colors"
                            aria-label={speakingIndex === i ? 'Stop audio' : 'Play audio'}
                          >
                            {speakingIndex === i ? <Square className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                            {speakingIndex === i ? 'Stop' : 'Listen'}
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="break-words">{msg.content}</p>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-lg px-3 py-2 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="pt-3 border-t border-border">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask about crypto, your portfolio, or anything..."
              className="flex-1"
              disabled={isLoading}
            />
            <Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

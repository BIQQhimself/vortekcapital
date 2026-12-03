import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpFromLine, CandlestickChart, KeyRound, Layers, Loader2, MessageSquare, Plus, Send, ShieldAlert, Wallet } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Thread, ThreadDetail } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/common/Primitives";
import { EmptyState, InlineError, InlineNote, LoadingPanel } from "@/components/common/States";
import { dateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const TOPICS = [
  { key: "deposit", label: "Deposit", icon: Wallet, hint: "A test payment is missing or still pending." },
  { key: "withdrawal", label: "Withdrawal", icon: ArrowUpFromLine, hint: "Review, decline or payout questions." },
  { key: "pin", label: "PIN setup", icon: KeyRound, hint: "Start a private PIN setup or reset." },
  { key: "trading", label: "Trading", icon: CandlestickChart, hint: "Trade settlement or market data." },
  { key: "plans", label: "Plans", icon: Layers, hint: "Daily results or maturity." },
  { key: "other", label: "Something else", icon: MessageSquare, hint: "Anything not listed." },
];

export default function Support() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [topic, setTopic] = useState("deposit");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);

  const threads = useQuery({ queryKey: ["support-threads"], queryFn: () => api.get<{ threads: Thread[] }>("/api/support/threads"), refetchInterval: 15_000 });
  const thread = useQuery({
    queryKey: ["support-thread", activeId],
    queryFn: () => api.get<{ thread: ThreadDetail }>(`/api/support/threads/${activeId}`),
    enabled: Boolean(activeId),
    refetchInterval: 8_000,
  });

  const create = useMutation({
    mutationFn: () => api.post<{ thread: ThreadDetail }>("/api/support/threads", { topic, subject: subject || TOPICS.find((entry) => entry.key === topic)?.label, body }),
    onSuccess: (result) => {
      toast.success("Conversation started", { description: "Support replies appear here and in notifications." });
      setComposing(false);
      setSubject("");
      setBody("");
      setError(null);
      setActiveId(result.thread.id);
      queryClient.invalidateQueries({ queryKey: ["support-threads"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const send = useMutation({
    mutationFn: () => api.post(`/api/support/threads/${activeId}/messages`, { body: reply }),
    onSuccess: () => {
      setReply("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["support-thread", activeId] });
      queryClient.invalidateQueries({ queryKey: ["support-threads"] });
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  if (activeId) {
    const detail = thread.data?.thread;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setActiveId(null)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden /> All conversations
          </Button>
        </div>
        <div className="panel">
          <div className="panel-header">
            <div>
              <h1 className="text-sm font-semibold">{detail?.subject ?? "Conversation"}</h1>
              <p className="text-[11px] text-muted-foreground">
                {detail ? `${detail.topic} · ${detail.status}` : "Loading"} {detail ? `· started ${dateTime(detail.createdAt)}` : ""}
              </p>
            </div>
          </div>
          {thread.isLoading || !detail ? (
            <div className="p-4">
              <LoadingPanel label="Loading conversation" />
            </div>
          ) : (
            <>
              <div className="max-h-[52vh] space-y-3 overflow-y-auto p-4">
                {detail.messages.map((message) => (
                  <div key={message.id} className={cn("flex", message.senderRole === "user" ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-xl px-3 py-2 text-sm",
                        message.senderRole === "user" ? "bg-primary/15 text-foreground" : "border border-border bg-surface text-foreground",
                      )}
                    >
                      <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">{message.senderRole === "user" ? "You" : "Vortek support"}</p>
                      <p className="whitespace-pre-wrap leading-relaxed">{message.body}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{timeAgo(message.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border p-3">
                <div className="flex gap-2">
                  <Input
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Write a reply"
                    aria-label="Reply message"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && reply.trim()) send.mutate();
                    }}
                  />
                  <Button disabled={!reply.trim() || send.isPending} onClick={() => send.mutate()}>
                    {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                    <span className="sr-only">Send</span>
                  </Button>
                </div>
                <InlineError message={error} />
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldAlert className="h-3 w-3" aria-hidden /> Never share your withdrawal PIN here. Staff will never ask for it.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Human support</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">Get help</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Pick a topic. Conversations are shared with the Super Admin inbox and replies arrive in your notifications.</p>
        </div>
        <Button onClick={() => setComposing((value) => !value)} aria-expanded={composing}>
          <Plus className="mr-1.5 h-4 w-4" aria-hidden /> New conversation
        </Button>
      </div>

      <section className="panel" aria-labelledby="support-topics">
        <div className="panel-header">
          <h2 id="support-topics" className="text-sm font-semibold">Choose a topic</h2>
          <span className="text-xs text-muted-foreground">One shared inbox</span>
        </div>
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => {
                setTopic(entry.key);
                setComposing(true);
              }}
              className="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary/10">
                <entry.icon className="h-3.5 w-3.5 text-primary" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium">{entry.label}</span>
                <span className="mt-0.5 block text-[10px] leading-snug text-muted-foreground">{entry.hint}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-start gap-2 border-t border-border/70 px-4 py-3 text-[11px] text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
          <p>Never share your withdrawal PIN or password in a message. Staff can start a reset, but only you can set the PIN, inside Settings.</p>
        </div>
      </section>

      {composing ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="text-sm font-semibold">Start a conversation</h2>
          </div>
          <div className="panel-body space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TOPICS.map((entry) => (
                <button
                  key={entry.key}
                  onClick={() => setTopic(entry.key)}
                  className={cn(
                    "flex items-start gap-2 rounded-lg border px-3 py-2 text-left",
                    topic === entry.key ? "border-primary/50 bg-primary/10" : "border-border hover:bg-muted/40",
                  )}
                >
                  <entry.icon className={cn("mt-0.5 h-4 w-4", topic === entry.key ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span>
                    <span className="block text-xs font-medium">{entry.label}</span>
                    <span className="mt-0.5 block text-[10px] leading-snug text-muted-foreground">{entry.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <Field label="Subject" htmlFor="thread-subject">
              <Input id="thread-subject" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Short summary" />
            </Field>
            <Field label="Message" htmlFor="thread-body">
              <Textarea id="thread-body" rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Tell us what you need help with" />
            </Field>
            <InlineError message={error} />
            <InlineNote>For a PIN reset, support only flips a reset flag. You choose the new PIN privately in Settings; nobody on the team can see it.</InlineNote>
            <div className="flex gap-2">
              <Button disabled={body.trim().length < 5 || create.isPending} onClick={() => create.mutate()}>
                {create.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null} Send message
              </Button>
              <Button variant="ghost" onClick={() => setComposing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-header">
          <h2 className="text-sm font-semibold">Your conversations</h2>
          <span className="text-xs text-muted-foreground">{threads.data?.threads.length ?? 0} total</span>
        </div>
        {threads.isLoading ? (
          <div className="p-4">
            <LoadingPanel label="Loading conversations" />
          </div>
        ) : (threads.data?.threads.length ?? 0) === 0 ? (
          <div className="p-4">
            <EmptyState title="No conversations yet" description="Start one above if anything is unclear." icon={MessageSquare} compact />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {threads.data!.threads.map((entry) => (
              <li key={entry.id}>
                <button onClick={() => setActiveId(entry.id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{entry.subject}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {entry.topic} · {timeAgo(entry.lastMessageAt)} · {entry.status}
                    </p>
                  </div>
                  {entry.unreadUser ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">{entry.unreadUser} new</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Crown, Flame, Gift, Loader2 } from "lucide-react";

type Quest = {
  id: string; title: string; description: string | null; activity_type: string;
  target_count: number; reward_amount: number; progress: number; claimed: boolean;
};
type Rewards = {
  volume: number; streak: number;
  tier: { name: string; perks: string | null } | null;
  next_tier: { name: string; min_volume: number } | null;
  quests: Quest[];
};

export function RewardsPanel() {
  const [data, setData] = useState<Rewards | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_my_rewards" as any);
    if (!error) setData(data as unknown as Rewards);
  }, []);

  useEffect(() => { load(); }, [load]);

  const claim = async (id: string) => {
    setClaiming(id);
    const { data: amt, error } = await supabase.rpc("claim_quest" as any, { p_quest_id: id });
    setClaiming(null);
    if (error) return toast({ title: "Couldn't claim", description: error.message, variant: "destructive" });
    toast({ title: "Reward claimed", description: `$${Number(amt).toFixed(2)} added to your balance` });
    load();
  };

  if (!data) return null;
  const nextPct = data.next_tier ? Math.min(100, (data.volume / data.next_tier.min_volume) * 100) : 100;

  return (
    <div className="glass-card rounded-2xl p-5 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Crown className="h-4 w-4 text-accent" /> VIP level</div>
          <p className="text-2xl font-display font-bold text-foreground">{data.tier?.name ?? "Member"}</p>
          {data.tier?.perks && <p className="text-xs text-muted-foreground">{data.tier.perks}</p>}
          {data.next_tier && (
            <>
              <Progress value={nextPct} className="h-1.5" />
              <p className="text-xs text-muted-foreground tabular-nums">
                ${data.volume.toFixed(0)} / ${Number(data.next_tier.min_volume).toFixed(0)} to {data.next_tier.name}
              </p>
            </>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Flame className="h-4 w-4 text-accent" /> Activity streak</div>
          <p className="text-2xl font-display font-bold text-foreground tabular-nums">{data.streak} {data.streak === 1 ? "day" : "days"}</p>
          <p className="text-xs text-muted-foreground">Deposit, withdraw or invest daily to keep it going.</p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground"><Gift className="h-4 w-4 text-primary" /> Quests</div>
        {data.quests.length === 0 && <p className="text-xs text-muted-foreground">No quests right now.</p>}
        {data.quests.map((q) => {
          const done = q.progress >= q.target_count;
          return (
            <div key={q.id} className="flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/30 p-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{q.title}</p>
                <Progress value={Math.min(100, (q.progress / q.target_count) * 100)} className="h-1 mt-1.5" />
                <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
                  {Math.min(q.progress, q.target_count)}/{q.target_count} · ${Number(q.reward_amount).toFixed(2)} reward
                </p>
              </div>
              <Button size="sm" variant={done && !q.claimed ? "default" : "outline"}
                disabled={!done || q.claimed || claiming === q.id} onClick={() => claim(q.id)}>
                {claiming === q.id ? <Loader2 className="h-3 w-3 animate-spin" /> : q.claimed ? "Claimed" : "Claim"}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

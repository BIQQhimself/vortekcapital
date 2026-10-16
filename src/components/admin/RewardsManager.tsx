import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Trash2 } from "lucide-react";

const db = supabase as any;

export function RewardsManager() {
  const [tiers, setTiers] = useState<any[]>([]);
  const [quests, setQuests] = useState<any[]>([]);
  const [claims, setClaims] = useState<number>(0);
  const [tier, setTier] = useState({ name: "", min_volume: "", perks: "" });
  const [quest, setQuest] = useState({ title: "", activity_type: "deposit", target_count: "1", reward_amount: "" });
  const { toast } = useToast();

  const load = useCallback(async () => {
    const [t, q, c] = await Promise.all([
      db.from("vip_tiers").select("*").order("min_volume"),
      db.from("quests").select("*").order("created_at"),
      db.from("quest_claims").select("id", { count: "exact", head: true }),
    ]);
    setTiers(t.data ?? []); setQuests(q.data ?? []); setClaims(c.count ?? 0);
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (p: Promise<any>) => {
    const { error } = await p;
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    load();
  };

  const addTier = () => {
    if (!tier.name || tier.min_volume === "") return;
    run(db.from("vip_tiers").insert({ name: tier.name, min_volume: Number(tier.min_volume), perks: tier.perks || null }));
    setTier({ name: "", min_volume: "", perks: "" });
  };
  const addQuest = () => {
    if (!quest.title || !quest.reward_amount) return;
    run(db.from("quests").insert({ title: quest.title, activity_type: quest.activity_type,
      target_count: Number(quest.target_count) || 1, reward_amount: Number(quest.reward_amount) }));
    setQuest({ title: "", activity_type: "deposit", target_count: "1", reward_amount: "" });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-semibold text-foreground">VIP levels</h3>
        <p className="text-xs text-muted-foreground">Levels unlock from a user's total approved deposits and investments.</p>
        {tiers.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2.5 text-sm">
            <div><span className="font-medium text-foreground">{t.name}</span>
              <span className="text-muted-foreground tabular-nums"> · from ${Number(t.min_volume).toLocaleString()}</span>
              {t.perks && <p className="text-xs text-muted-foreground">{t.perks}</p>}</div>
            <Button size="icon" variant="ghost" onClick={() => run(db.from("vip_tiers").delete().eq("id", t.id))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
        <div className="grid grid-cols-3 gap-2">
          <Input placeholder="Name" value={tier.name} onChange={(e) => setTier({ ...tier, name: e.target.value })} />
          <Input type="number" placeholder="Min $" value={tier.min_volume} onChange={(e) => setTier({ ...tier, min_volume: e.target.value })} />
          <Input placeholder="Perks" value={tier.perks} onChange={(e) => setTier({ ...tier, perks: e.target.value })} />
        </div>
        <Button size="sm" onClick={addTier}>Add level</Button>
      </div>

      <div className="glass-card rounded-2xl p-5 space-y-3">
        <h3 className="font-display font-semibold text-foreground">Quests & streaks</h3>
        <p className="text-xs text-muted-foreground tabular-nums">{claims} rewards claimed so far.</p>
        {quests.map((q) => (
          <div key={q.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 p-2.5 text-sm">
            <div className="min-w-0"><span className="font-medium text-foreground">{q.title}</span>
              <p className="text-xs text-muted-foreground tabular-nums">{q.target_count}× {q.activity_type} · ${Number(q.reward_amount).toFixed(2)}</p></div>
            <div className="flex items-center gap-1">
              <Switch checked={q.is_active} onCheckedChange={(v) => run(db.from("quests").update({ is_active: v }).eq("id", q.id))} />
              <Button size="icon" variant="ghost" onClick={() => run(db.from("quests").delete().eq("id", q.id))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Title" value={quest.title} onChange={(e) => setQuest({ ...quest, title: e.target.value })} />
          <Select value={quest.activity_type} onValueChange={(v) => setQuest({ ...quest, activity_type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="deposit">Deposits</SelectItem>
              <SelectItem value="withdrawal">Withdrawals</SelectItem>
              <SelectItem value="investment">Investments</SelectItem>
              <SelectItem value="streak">Daily streak (days)</SelectItem>
            </SelectContent>
          </Select>
          <Input type="number" placeholder="Target count" value={quest.target_count} onChange={(e) => setQuest({ ...quest, target_count: e.target.value })} />
          <Input type="number" placeholder="Reward $" value={quest.reward_amount} onChange={(e) => setQuest({ ...quest, reward_amount: e.target.value })} />
        </div>
        <Button size="sm" onClick={addQuest}>Add quest</Button>
      </div>
    </div>
  );
}

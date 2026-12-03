import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { Notification } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/common/States";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Notifications() {
  const queryClient = useQueryClient();
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => api.get<{ notifications: Notification[]; unread: number }>("/api/notifications") });

  const markAll = useMutation({
    mutationFn: () => api.post("/api/notifications/read-all", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
  });

  const markOne = useMutation({
    mutationFn: (id: string) => api.post(`/api/notifications/${id}/read`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
  });

  if (notifications.isLoading) return <LoadingPanel label="Loading notifications" />;
  if (notifications.isError) return <ErrorState message="Notifications could not load." onRetry={() => notifications.refetch()} />;

  const list = notifications.data?.notifications ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Updates</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">Support replies and account changes stay in-app. Email is reserved for confirmed money events.</p>
        </div>
        <Button variant="outline" disabled={!notifications.data?.unread || markAll.isPending} onClick={() => markAll.mutate()}>
          <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden /> Mark all read
        </Button>
      </div>

      {list.length === 0 ? (
        <EmptyState title="You're all caught up" description="New notifications will appear here." icon={Bell} />
      ) : (
        <ul className="panel divide-y divide-border/70">
          {list.map((notification) => (
            <li key={notification.id} className={cn("flex items-start gap-3 px-4 py-3.5", !notification.readAt && "bg-primary/[0.04]")}>
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", notification.readAt ? "bg-border" : "bg-primary")} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">{notification.title}</p>
                  <span className="text-[11px] text-muted-foreground">{timeAgo(notification.createdAt)}</span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{notification.body}</p>
                <div className="mt-1.5 flex gap-3 text-xs">
                  {notification.link ? (
                    <Link to={notification.link} className="text-primary hover:underline" onClick={() => !notification.readAt && markOne.mutate(notification.id)}>
                      Open
                    </Link>
                  ) : null}
                  {!notification.readAt ? (
                    <button className="text-muted-foreground hover:text-foreground" onClick={() => markOne.mutate(notification.id)}>
                      Mark read
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

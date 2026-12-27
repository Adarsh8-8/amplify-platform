"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { NotificationItem } from "@/types/domain";
import { formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function NotificationsClient({ items }: { items: NotificationItem[] }) {
  const router = useRouter();

  const markRead = async (notificationId?: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(notificationId ? { notificationId } : { markAll: true }),
    });
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => markRead()}>
          Mark all as read
        </Button>
      </div>

      {items.length === 0 ? (
        <Card className="p-10 text-center text-xs text-[#6B7069]">No notifications.</Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className="p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#141713]">{n.title}</span>
                  {!n.isRead && <Badge variant="accent">Unread</Badge>}
                </div>
                <p className="text-xs text-[#494E48]">{n.body}</p>
                <div className="text-[11px] text-[#6B7069]">{formatDateTime(n.createdAt)}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.actionUrl && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={n.actionUrl}>Open</Link>
                  </Button>
                )}
                {!n.isRead && (
                  <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

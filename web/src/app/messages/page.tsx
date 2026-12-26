"use client";

import { MessageCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Chat } from "@/components/Chat";
import { useSession } from "@/components/session";
import { Avatar, Empty, Spinner } from "@/components/ui";
import { ago, useApi } from "@/lib/client";

type Conv = {
  id: number;
  listing_title: string;
  other_name: string;
  other_color: string;
  last_body: string | null;
  last_at: string | null;
  updated_at: string;
};

function Inbox() {
  const { me, ready } = useSession();
  const router = useRouter();
  const sp = useSearchParams();
  useEffect(() => {
    if (ready && !me) router.replace("/login?next=/messages");
  }, [ready, me, router]);
  const { data, loading } = useApi<{ conversations: Conv[] }>(me ? "/api/conversations" : null, { poll: 5000 });
  const current = Number(sp.get("c")) || data?.conversations[0]?.id;

  if (loading || !data) return <Spinner />;
  if (!data.conversations.length)
    return (
      <Empty icon={<MessageCircle />} title="No messages yet">
        Message a seller from any service page.
      </Empty>
    );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-5 text-3xl font-black">Inbox</h1>
      <div className="card grid h-[70vh] overflow-hidden md:grid-cols-[320px_1fr]">
        <div className="overflow-y-auto border-r border-slate-100">
          {data.conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => router.replace(`/messages?c=${c.id}`)}
              className={`flex w-full items-start gap-3 border-b border-slate-50 p-3 text-left ${c.id === current ? "bg-brand-50" : "hover:bg-slate-50"}`}
            >
              <Avatar name={c.other_name} color={c.other_color} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2">
                  <p className="truncate font-semibold">{c.other_name}</p>
                  <span className="shrink-0 text-xs text-slate-400">{ago(c.last_at || c.updated_at)}</span>
                </div>
                <p className="truncate text-xs text-slate-500">{c.listing_title}</p>
                <p className="mt-0.5 truncate text-sm text-slate-600">{c.last_body || "No messages yet"}</p>
              </div>
            </button>
          ))}
        </div>
        {current ? <Chat key={current} id={current} className="hidden h-full md:flex" /> : null}
        {current ? (
          <Chat key={`m${current}`} id={current} className="h-[60vh] border-t border-slate-100 md:hidden" />
        ) : null}
      </div>
    </div>
  );
}

export default function Messages() {
  return (
    <Suspense fallback={<Spinner />}>
      <Inbox />
    </Suspense>
  );
}

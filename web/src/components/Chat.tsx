"use client";

import { Info, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, useApi } from "@/lib/client";
import { useSession } from "./session";
import { Avatar } from "./ui";

type Msg = {
  id: number;
  sender_id: number;
  body: string;
  kind: string;
  created_at: string;
  sender_name: string;
  sender_color: string;
};
type Thread = {
  messages: Msg[];
  info: { listing_title: string; buyer_name: string; seller_name: string; buyer_id: number; seller_id: number };
  orders: { id: number; status: string }[];
};

/** A conversation that polls every 3 seconds, so both sides see new messages without a refresh. */
export function Chat({ id, className = "", header = true }: { id: number; className?: string; header?: boolean }) {
  const { me } = useSession();
  const { data, reload } = useApi<Thread>(`/api/conversations/${id}`, { poll: 3000 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const count = data?.messages.length || 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await api(`/api/conversations/${id}`, { body: { body: text } });
      setText("");
      await reload();
    } finally {
      setSending(false);
    }
  };
  const other = data && me ? (me.id === data.info.buyer_id ? data.info.seller_name : data.info.buyer_name) : "";

  return (
    <div className={`flex flex-col overflow-hidden ${className}`}>
      {header && data ? (
        <div className="border-b border-slate-100 px-4 py-3">
          <p className="font-semibold">{other}</p>
          <p className="truncate text-xs text-slate-500">{data.info.listing_title}</p>
        </div>
      ) : null}
      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
        {data?.messages.map((m) =>
          m.kind === "event" ? (
            <div
              key={m.id}
              className="mx-auto flex max-w-md items-start gap-2 rounded-xl bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200"
            >
              <Info size={14} className="mt-0.5 shrink-0 text-brand-600" /> {m.body}
            </div>
          ) : (
            <div key={m.id} className={`flex items-end gap-2 ${m.sender_id === me?.id ? "flex-row-reverse" : ""}`}>
              <Avatar name={m.sender_name} color={m.sender_color} size={26} />
              <div
                className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${m.sender_id === me?.id ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-white ring-1 ring-slate-200"}`}
              >
                {m.body}
                <div className={`mt-0.5 text-[10px] ${m.sender_id === me?.id ? "text-emerald-100" : "text-slate-400"}`}>
                  {new Date(m.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ),
        )}
        {data && !data.messages.length ? (
          <p className="py-8 text-center text-sm text-slate-400">Say hello and share the details of what you need.</p>
        ) : null}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-slate-100 bg-white p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a message"
          className="input"
          aria-label="Message"
        />
        <button disabled={sending || !text.trim()} className="btn-primary px-3" aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

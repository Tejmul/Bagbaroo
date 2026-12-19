"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Paperclip, ShieldCheck, X } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { inputStyle } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { IMAGES_AND_PDF, openFile, upload } from "@/features/files/upload";
import { ItineraryList, nextItem } from "@/features/itinerary/itinerary-list";
import { api, take } from "@/lib/api/client";
import { asApiError } from "@/lib/api/error";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { date, dateRange, time, weekday } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { putMessage, useChat, useMessages, type Message } from "./data";
import { sendLive } from "./realtime";

type ChatInfo = Dto<"ChatDto">;
const ROLE = { user: "Traveller", vendor: "Trip Partner", admin: "You" } as const;

/** The trip chat, the same for all three roles. What each person may see is decided by the server. */
export function Chat({ id, back, className }: { id: string; back: ReactNode; className?: string }) {
  const chat = useChat(id);
  return (
    <div className={cn("mx-auto flex w-full max-w-[760px] flex-col", className)}>
      <Loaded query={chat}>{(c) => <Conversation chat={c} back={back} />}</Loaded>
    </div>
  );
}

function Conversation({ chat, back }: { chat: ChatInfo; back: ReactNode }) {
  const admin = useSession().profile?.role === "admin";
  return (
    <>
      <header className="grid grid-cols-[minmax(0,1fr)] gap-2 border-b border-line bg-surface px-4 pb-3 pt-1">
        {back}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h1 className="display text-h3">
            {chat.destination}
            {chat.departAt && (
              <span className="font-sans text-body font-normal text-muted">
                {" "}
                · {dateRange(chat.departAt, chat.nights ?? 0, chat.timezone)}
              </span>
            )}
          </h1>
          <p className="font-mono text-small text-muted">{chat.reference}</p>
        </div>
        {admin && (
          <p className="text-small text-muted">
            {chat.members
              .filter((m) => !m.me)
              .map((m) => `${m.name} (${ROLE[m.role ?? "user"].toLowerCase()})`)
              .join(" · ")}
          </p>
        )}
        <PinnedPlan chat={chat} />
      </header>
      <Thread chat={chat} admin={admin} />
      {chat.canWrite ? (
        <Composer chatId={chat.id} />
      ) : (
        <p className="border-t border-line bg-surface p-4 text-center text-muted">
          This trip was cancelled, so the chat is closed.
        </p>
      )}
    </>
  );
}

function PinnedPlan({ chat }: { chat: ChatInfo }) {
  const [open, setOpen] = useState(false);
  const now = useNow();
  const next = now ? nextItem(chat.itinerary, now) : null;
  if (!chat.itinerary.length)
    return (
      <p className="rounded-control bg-page px-3 py-2 text-small text-muted">
        The itinerary will be pinned here once it is added.
      </p>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-w-0 items-center justify-between gap-3 rounded-control border border-line bg-page px-3 py-2 text-left hover:border-brand"
      >
        <span className="min-w-0 flex-1">
          {next ? (
            <>
              <span className="block text-small text-muted">
                Next: {weekday(next.startsAt, chat.timezone)} {date(next.startsAt, chat.timezone)},{" "}
                <span className="font-mono">{time(next.startsAt, chat.timezone)}</span>
              </span>
              <span className="block break-words font-semibold">{next.title}</span>
              {next.details && <span className="block truncate text-small">{next.details}</span>}
            </>
          ) : (
            <span className="font-semibold">Everything on the plan is done</span>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-small font-semibold text-brand">
          Whole plan <ChevronDown className="size-4" aria-hidden />
        </span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Itinerary">
        <ItineraryList items={chat.itinerary} timezone={chat.timezone} />
      </Dialog>
    </>
  );
}

function Thread({ chat, admin }: { chat: ChatInfo; admin: boolean }) {
  const messages = useMessages(chat.id);
  const box = useRef<HTMLDivElement>(null);
  const list = [...(messages.data?.pages.flatMap((p) => p.items) ?? [])].reverse();
  const newest = list.at(-1)?.id;
  const client = useQueryClient();

  // Stay at the newest message, and keep the place when older ones are loaded above.
  const height = useRef(0);
  const last = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (newest !== last.current) el.scrollTop = el.scrollHeight;
    else if (el.scrollHeight !== height.current) el.scrollTop += el.scrollHeight - height.current;
    last.current = newest;
    height.current = el.scrollHeight;
  }, [newest, list.length]);

  useEffect(() => {
    if (!newest) return;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      take(api.POST("/api/v1/chats/{id}/read", { params: { path: { id: chat.id } } })).then(
        () => {
          void client.invalidateQueries({ queryKey: ["chats"] });
          void client.invalidateQueries({ queryKey: ["notifications"] });
        },
        () => undefined,
      );
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [newest, chat.id, client]);

  const firstMasked = admin ? undefined : list.find((m) => m.wasMasked)?.id;
  return (
    <div ref={box} tabIndex={0} role="log" aria-label="Messages" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <Loaded query={messages}>
        {() => (
          <div className="grid gap-3">
            {messages.hasNextPage && (
              <Button
                kind="quiet"
                className="justify-self-center"
                busy={messages.isFetchingNextPage}
                onClick={() => void messages.fetchNextPage()}
              >
                Show earlier messages
              </Button>
            )}
            {!list.length && <EmptyState>No messages yet. Say hello.</EmptyState>}
            {list.map((m, i) => (
              <Fragment key={m.id}>
                {(i === 0 || date(m.createdAt) !== date(list[i - 1].createdAt)) && (
                  <p className="justify-self-center text-caption text-muted">{date(m.createdAt)}</p>
                )}
                <Bubble m={m} admin={admin} />
                {m.id === firstMasked && (
                  <p className="mx-auto flex max-w-sm gap-2 rounded-control bg-waiting-tint px-3 py-2 text-small text-waiting">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    Contact details are shared through us to keep your trip protected.
                  </p>
                )}
              </Fragment>
            ))}
          </div>
        )}
      </Loaded>
    </div>
  );
}

function Bubble({ m, admin }: { m: Message; admin: boolean }) {
  const [shown, setShown] = useState(false);
  const open = useAction(openFile);
  if (m.kind === "system" || m.kind === "itinerary")
    return (
      <p className="mx-auto max-w-md rounded-pill bg-waiting-tint px-4 py-1.5 text-center text-small text-waiting">
        {m.body}
      </p>
    );
  const who = m.mine
    ? "You"
    : admin && m.senderName
      ? `${m.senderName} (${ROLE[m.senderRole ?? "user"].toLowerCase()})`
      : m.senderAlias;
  return (
    <div className={cn("grid max-w-[85%] gap-1", m.mine ? "justify-self-end" : "justify-self-start")}>
      <p className={cn("text-caption text-muted", m.mine && "text-right")}>
        {who} · <time dateTime={m.createdAt}>{time(m.createdAt)}</time>
      </p>
      <div
        className={cn(
          "grid gap-2 rounded-card px-3.5 py-2.5",
          m.mine ? "bg-brand-tint" : "border border-line bg-surface",
        )}
      >
        {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
        {m.files.map((f, i) => (
          <button
            key={f.id}
            type="button"
            disabled={open.isPending}
            onClick={() => open.mutate(f.id)}
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-brand bg-surface px-3 text-small font-semibold text-brand"
          >
            <Paperclip className="size-4" strokeWidth={1.75} aria-hidden />
            Open {f.contentType === "application/pdf" ? "PDF" : "picture"}
            {m.files.length > 1 && ` ${i + 1}`}
            <span className="font-normal text-muted">{Math.max(1, Math.round(f.size / 1024))} KB</span>
          </button>
        ))}
        {admin && m.wasMasked && m.bodyOriginal && (
          <div className="border-t border-line pt-2 text-small">
            {shown && <p className="whitespace-pre-wrap break-words">{m.bodyOriginal}</p>}
            <button type="button" onClick={() => setShown(!shown)} className="min-h-9 font-semibold text-brand">
              {shown ? "Hide the original" : "Show what was hidden"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Composer({ chatId }: { chatId: string }) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<{ id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  // The same id goes with every try, so a message that is sent twice still arrives once.
  const clientId = useRef<string>(undefined);

  const send = useAction(
    async () => {
      clientId.current ??= crypto.randomUUID();
      const body = { body: text.trim(), fileIds: files.map((f) => f.id), clientId: clientId.current };
      return (
        (await sendLive(chatId, body)) ??
        (await take(api.POST("/api/v1/chats/{id}/messages", { params: { path: { id: chatId } }, body })))
      );
    },
    {
      onDone: (m) => {
        putMessage(client, m);
        clientId.current = undefined;
        setText("");
        setFiles([]);
      },
    },
  );
  const ready = (!!text.trim() || files.length > 0) && !uploading;
  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    setUploading(true);
    try {
      for (const file of [...list].slice(0, 5 - files.length)) {
        const done = await upload(file, "chat_attachment", chatId);
        setFiles((old) => [...old, { id: done.id, name: file.name }]);
      }
    } catch (e) {
      toast(asApiError(e).message, "error", asApiError(e).reference);
    } finally {
      setUploading(false);
      if (picker.current) picker.current.value = "";
    }
  };
  return (
    <form
      className="grid gap-2 border-t border-line bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !send.isPending) send.mutate();
      }}
    >
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f) => (
            <li
              key={f.id}
              className="inline-flex max-w-full items-center gap-1 rounded-control bg-brand-tint pl-3 text-small"
            >
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => setFiles(files.filter((x) => x.id !== f.id))}
                className="grid size-11 shrink-0 place-items-center"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={picker}
          type="file"
          accept={IMAGES_AND_PDF}
          multiple
          hidden
          onChange={(e) => void attach(e.target.files)}
        />
        <Button
          kind="quiet"
          className="px-3"
          busy={uploading}
          disabled={files.length >= 5}
          onClick={() => picker.current?.click()}
        >
          {!uploading && <Paperclip strokeWidth={1.75} aria-hidden />}
          <span className="max-sm:sr-only">Add file</span>
        </Button>
        <label className="sr-only" htmlFor="message">
          Type a message
        </label>
        <textarea
          id="message"
          rows={1}
          value={text}
          maxLength={4000}
          placeholder="Type a message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          className={cn(inputStyle, "max-h-36 flex-1 resize-none [field-sizing:content]")}
        />
        <Button type="submit" kind="primary" disabled={!ready} busy={send.isPending}>
          Send
        </Button>
      </div>
    </form>
  );
}

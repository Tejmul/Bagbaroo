"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { asApiError, ApiError } from "@/lib/api/error";
import type { Dto } from "@/lib/api/types";
import { freshToken, sessionEnded, useSession } from "@/lib/auth/session";
import { SOCKET_URL } from "@/lib/config";
import { putMessage, type Message } from "./data";

let socket: Socket | null = null;

/** One live connection per signed-in tab. The server decides what reaches it; this side only listens. */
export function useRealtime() {
  const client = useQueryClient();
  const { profile } = useSession();
  const id = profile?.id;
  useEffect(() => {
    if (!id) return;
    const live = io(`${SOCKET_URL}/chat`, {
      transports: ["websocket"],
      auth: (give) =>
        void freshToken().then(
          (token) => give({ token }),
          () => give({}),
        ),
    });
    socket = live;
    let wasConnected = false;
    live.on("connect", () => {
      // Anything missed while away is fetched again.
      if (wasConnected) void client.invalidateQueries();
      wasConnected = true;
    });
    // The server closes a connection when its token runs out; come back with a new one.
    live.on("disconnect", (reason) => {
      if (reason === "io server disconnect") setTimeout(() => socket === live && live.connect(), 1000);
    });
    live.on("connect_error", () => {
      if (!live.active) setTimeout(() => socket === live && live.connect(), 5000);
    });
    live.on("message:new", (m: Message) => {
      putMessage(client, m);
      void client.invalidateQueries({ queryKey: ["chats"] });
    });
    live.on("itinerary:updated", ({ chatId, items }: { chatId: string; items: Dto<"ItineraryItemDto">[] }) => {
      client.setQueryData<Dto<"ChatDto">>(["chat", chatId], (old) => old && { ...old, itinerary: items });
      void client.invalidateQueries({ queryKey: ["bookings"] });
    });
    // Every change of status comes with a notification, so the page in front of the person is brought up to date.
    live.on("notification:new", () => void client.invalidateQueries());
    live.on("session:ended", sessionEnded);
    return () => {
      socket = null;
      live.disconnect();
    };
  }, [client, id]);
}

type Ack<T> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };

/** Sends over the live connection. Returns null when there is none, so the caller can use the ordinary request. */
export async function sendLive(chatId: string, body: Dto<"SendMessageDto">): Promise<Message | null> {
  if (!socket?.connected) return null;
  let ack: Ack<Message>;
  try {
    ack = (await socket.timeout(8000).emitWithAck("message:send", { chatId, ...body })) as Ack<Message>;
  } catch {
    return null;
  }
  if (!ack.ok) throw asApiError(new ApiError(409, ack.error.code, ack.error.message, ack.error.fields));
  return ack.data;
}

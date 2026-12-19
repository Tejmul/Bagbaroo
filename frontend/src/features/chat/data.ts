"use client";

import { useInfiniteQuery, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { api, take } from "@/lib/api/client";
import type { Dto } from "@/lib/api/types";
import { useSession } from "@/lib/auth/session";

export type Message = Dto<"MessageDto">;
type Page = Dto<"MessageListDto">;

export function useChats() {
  const { profile } = useSession();
  const ready = !!profile && (profile.role !== "vendor" || profile.vendorStatus === "active");
  return useQuery({ queryKey: ["chats"], enabled: ready, queryFn: () => take(api.GET("/api/v1/chats")) });
}
export const useChat = (id: string) =>
  useQuery({
    queryKey: ["chat", id],
    queryFn: () => take(api.GET("/api/v1/chats/{id}", { params: { path: { id } } })),
  });
export const useMessages = (id: string) =>
  useInfiniteQuery({
    queryKey: ["chat", id, "messages"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      take(
        api.GET("/api/v1/chats/{id}/messages", { params: { path: { id }, query: { cursor: pageParam, limit: 30 } } }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

/** Adds a message to the newest page, or replaces it when it is already there. */
export function putMessage(client: QueryClient, m: Message) {
  client.setQueryData<InfiniteData<Page>>(["chat", m.chatId, "messages"], (old) => {
    if (!old) return old;
    if (old.pages.some((p) => p.items.some((x) => x.id === m.id))) return old;
    const [first, ...rest] = old.pages;
    return { ...old, pages: [{ ...first, items: [m, ...first.items] }, ...rest] };
  });
}

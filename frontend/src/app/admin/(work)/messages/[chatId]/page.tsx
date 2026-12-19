import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { Chat } from "@/features/chat/chat";

export const metadata: Metadata = { title: "Trip chat" };

export default async function Page({ params }: PageProps<"/admin/messages/[chatId]">) {
  return (
    <Chat
      id={(await params).chatId}
      back={<BackLink href="/admin/messages">Messages</BackLink>}
      className="-my-6 h-[calc(100dvh-3.5rem)] border-line max-md:-mx-4 max-md:w-auto md:border-x lg:h-dvh"
    />
  );
}

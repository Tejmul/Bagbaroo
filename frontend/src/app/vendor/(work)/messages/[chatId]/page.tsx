import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { Chat } from "@/features/chat/chat";

export const metadata: Metadata = { title: "Trip chat" };

export default async function Page({ params }: PageProps<"/vendor/messages/[chatId]">) {
  return (
    <Chat
      id={(await params).chatId}
      back={<BackLink href="/vendor/messages">Messages</BackLink>}
      className="-my-6 h-[calc(100dvh-7.5rem)] border-line max-md:-mx-4 max-md:w-auto md:-my-8 md:h-[calc(100dvh-3.6rem)] md:border-x"
    />
  );
}

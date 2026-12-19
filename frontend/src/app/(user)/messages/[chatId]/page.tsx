import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { Chat } from "@/features/chat/chat";

export const metadata: Metadata = { title: "Trip chat" };

export default async function Page({ params }: PageProps<"/messages/[chatId]">) {
  return (
    <main id="main" className="h-dvh">
      <Chat
        id={(await params).chatId}
        back={<BackLink href="/messages">Messages</BackLink>}
        className="h-full md:border-x md:border-line"
      />
    </main>
  );
}

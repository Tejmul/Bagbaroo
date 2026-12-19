import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/shell";
import { ChatList } from "@/features/chat/chat-list";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return (
    <>
      <PageHeader title="Messages" />
      <ChatList
        base="/vendor/messages"
        empty="The chat with a traveller opens here as soon as their trip is confirmed."
      />
    </>
  );
}

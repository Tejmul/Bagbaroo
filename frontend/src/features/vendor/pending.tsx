"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AuthFrame } from "@/features/auth/frame";
import { useAction } from "@/lib/api/hooks";
import { refresh, signOut, useSession } from "@/lib/auth/session";

/** V4: until the admin approves, and for an account that is on hold. */
export function Pending() {
  const router = useRouter();
  const { profile } = useSession();
  const active = profile?.vendorStatus === "active";
  useEffect(() => {
    if (active) router.replace("/vendor/requests");
  }, [active, router]);
  const look = useAction(refresh);
  const leave = useAction(signOut, { onDone: () => router.replace("/sign-in?as=partner") });
  const held = profile?.vendorStatus === "suspended";
  return (
    <AuthFrame
      title={held ? "Your account is on hold" : "We are checking your account"}
      note={
        held
          ? "You cannot receive requests at the moment. Please contact us."
          : "We will email you as soon as it is approved. You can close this page."
      }
    >
      <div className="flex gap-3 [&>*]:flex-1">
        <Button busy={look.isPending} onClick={() => look.mutate()}>
          Check again
        </Button>
        <Button kind="quiet" busy={leave.isPending} onClick={() => leave.mutate()}>
          Sign out
        </Button>
      </div>
    </AuthFrame>
  );
}

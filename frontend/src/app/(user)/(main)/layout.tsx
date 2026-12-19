import { UserShell } from "@/components/layout/user-shell";

export default function Layout({ children }: LayoutProps<"/">) {
  return <UserShell>{children}</UserShell>;
}

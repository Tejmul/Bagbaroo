import { AdminShell } from "@/components/layout/admin-shell";
import { RequireRole } from "@/components/layout/require-role";

export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <RequireRole role="admin">
      <AdminShell>{children}</AdminShell>
    </RequireRole>
  );
}

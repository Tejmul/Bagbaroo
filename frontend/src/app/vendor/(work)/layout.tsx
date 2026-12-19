import { RequireRole } from "@/components/layout/require-role";
import { VendorShell } from "@/components/layout/vendor-shell";

export default function Layout({ children }: LayoutProps<"/vendor">) {
  return (
    <RequireRole role="vendor">
      <VendorShell>{children}</VendorShell>
    </RequireRole>
  );
}

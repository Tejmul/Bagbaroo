import { RequireRole } from "@/components/layout/require-role";

export default function Layout({ children }: LayoutProps<"/">) {
  return <RequireRole role="user">{children}</RequireRole>;
}

import { UserShell } from "@/components/layout/user-shell";

/** Home and the catalogue: wider than the pages about one trip. */
export default function Layout({ children }: LayoutProps<"/">) {
  return <UserShell wide>{children}</UserShell>;
}

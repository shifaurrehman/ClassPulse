import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardRouteLayout({ children }: PropsWithChildren) {
  return children;
}

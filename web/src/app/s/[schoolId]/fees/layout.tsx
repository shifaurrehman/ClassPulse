import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Fees" };

export default function FeesRouteLayout({ children }: PropsWithChildren) {
  return children;
}

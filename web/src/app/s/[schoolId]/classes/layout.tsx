import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Classes" };

export default function ClassesRouteLayout({ children }: PropsWithChildren) {
  return children;
}

import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Teachers" };

export default function TeachersRouteLayout({ children }: PropsWithChildren) {
  return children;
}

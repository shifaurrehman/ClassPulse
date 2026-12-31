import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Students" };

export default function StudentsRouteLayout({ children }: PropsWithChildren) {
  return children;
}

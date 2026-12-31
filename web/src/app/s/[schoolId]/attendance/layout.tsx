import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

export const metadata: Metadata = { title: "Attendance" };

export default function AttendanceRouteLayout({ children }: PropsWithChildren) {
  return children;
}

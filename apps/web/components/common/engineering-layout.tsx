import type { ReactNode } from "react";
export default function EngineeringLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <div data-theme="engineering">{children}</div>;
}

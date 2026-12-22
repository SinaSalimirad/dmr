import { useEffect, useState } from "react";

export function useReportDate() {
  const [date, set] = useState("");
  useEffect(() => {
    const d = new Date();
    set(
      sessionStorage.getItem("dmr:report-date") ||
        new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 10),
    );
  }, []);
  return [
    date,
    (value: string) => {
      if (value) {
        sessionStorage.setItem("dmr:report-date", value);
        set(value);
      }
    },
  ] as const;
}

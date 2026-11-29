import { CheckCircle2 } from "lucide-react";
import { APP_CONFIG } from "@/config/constants";

export function SubmissionStatus({ savedAt }: { savedAt: Date }) {
  const time = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: APP_CONFIG.timeZone,
  }).format(savedAt);

  return (
    <span role="status" className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
      <CheckCircle2 className="size-4 shrink-0" aria-hidden />
      <span>Terkirim pukul {time}</span>
    </span>
  );
}

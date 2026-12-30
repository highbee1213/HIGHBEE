import { useMemo, useState } from "react";
import { ExternalLink, Play, Search, Trash2 } from "lucide-react";
import type { CommandLogEntry } from "../types/assistant";
import { formatRelativeTime } from "../data/defaults";
import { AppIconBadge } from "./AppIcon";

interface HistoryViewProps {
  history: CommandLogEntry[];
  onRerun: (command: string) => void;
  onClearHistory: () => void;
}

type FilterKey = "all" | "messaging" | "productivity" | "system";

const FILTER_MAP: Record<Exclude<FilterKey, "all">, string[]> = {
  messaging: ["whatsapp", "messages", "telegram", "slack", "gmail", "phone", "facetime"],
  productivity: ["calendar", "reminders", "notes", "clock"],
  system: ["settings", "spotify", "maps", "camera", "weather", "system"],
};

export function HistoryView({ history, onRerun, onClearHistory }: HistoryViewProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((entry) => {
      if (filter !== "all" && !FILTER_MAP[filter].includes(entry.plan.appId)) {
        return false;
      }
      if (!q) return true;
      return (
        entry.rawCommand.toLowerCase().includes(q) ||
        entry.plan.appName.toLowerCase().includes(q) ||
        (entry.plan.recipient || "").toLowerCase().includes(q) ||
        entry.plan.spokenReply.toLowerCase().includes(q)
      );
    });
  }, [history, filter, search]);

  return (
    <div className="anim-rise-in space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
            Command history
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Review every hands-free action Highbee executed, open native links, or replay a command.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[#64748B] hover:text-[#DC2626] hover:bg-[#FDECEC]/70 transition-colors self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear history</span>
          </button>
        )}
      </div>

      {/* Filters and search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EDF1F7] rounded-xl self-start">
          {(["all", "messaging", "productivity", "system"] as FilterKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                filter === key
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {key === "system" ? "Device & media" : key}
            </button>
          ))}
        </div>

        <label className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search commands..."
            className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
          />
        </label>
      </div>

      {/* Ledger */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No commands recorded yet</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Say “Hey Highbee” or run a quick prompt from the Assistant tab to see actions here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F1F5F9]">
            {filtered.map((entry) => (
              <li
                key={entry.id}
                className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <AppIconBadge appId={entry.plan.appId} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      “{entry.rawCommand}”
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                      {entry.status === "error"
                        ? entry.errorMessage || "Unable to complete command"
                        : entry.plan.spokenReply}
                    </p>
                    <div className="mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] text-[#64748B]">
                      <span>{entry.plan.appName}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.status === "completed"
                          ? "Completed"
                          : entry.status === "pending_confirmation"
                            ? "Awaiting confirmation"
                            : "Needs attention"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatRelativeTime(entry.timestamp)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {entry.deepLinkUrl && (
                    <a
                      href={entry.deepLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap"
                    >
                      <span>{entry.deepLinkLabel || "Open app"}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onRerun(entry.rawCommand)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run again</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

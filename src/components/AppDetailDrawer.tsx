import { Check, ExternalLink, Mic, X } from "lucide-react";
import type { ConnectedApp, Contact, PhoneState } from "../types/assistant";
import { buildDeepLink, formatRelativeTime, formatTimerSeconds } from "../data/defaults";
import { AppIconBadge } from "./AppIcon";

interface AppDetailDrawerProps {
  app: ConnectedApp;
  phone: PhoneState;
  contacts: Contact[];
  onClose: () => void;
  onToggleAutoSend: (appId: ConnectedApp["id"]) => void;
  onRunCommand: (command: string) => void;
  onToggleReminder: (id: string) => void;
}

export function AppDetailDrawer({
  app,
  phone,
  contacts,
  onClose,
  onToggleAutoSend,
  onRunCommand,
  onToggleReminder,
}: AppDetailDrawerProps) {
  const appMessages = phone.messages.filter((m) => m.appId === app.id);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${app.name} details`}
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div className="anim-slide-in-right w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppIconBadge appId={app.id} size="lg" />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#0F172A] truncate">{app.name}</h2>
              <p className="text-xs text-[#64748B] capitalize">{app.category}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app details"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <p className="text-sm text-[#475569] leading-relaxed">{app.description}</p>

          {/* Auto-send hands-free toggle */}
          <div className="rounded-xl bg-[#F6F8FB] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Hands-free auto-send</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Execute actions automatically without waiting for a tap.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={app.autoSend}
              onClick={() => onToggleAutoSend(app.id)}
              className={`relative w-12 h-7 rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
                app.autoSend ? "bg-[#2563EB]" : "bg-[#CBD5E1]"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  app.autoSend ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Try voice commands */}
          <div>
            <h3 className="text-xs font-semibold text-[#64748B] mb-2.5">Try saying</h3>
            <div className="space-y-2">
              {app.exampleCommands.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    onRunCommand(cmd);
                    onClose();
                  }}
                  className="w-full min-h-[44px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 text-left text-sm text-[#0F172A] transition-colors cursor-pointer"
                >
                  <span className="truncate">“{cmd}”</span>
                  <Mic className="w-4 h-4 text-[#2563EB] shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Live App Data */}
          {(app.id === "whatsapp" || app.id === "messages" || app.id === "telegram" || app.id === "slack") && (
            <div>
              <h3 className="text-xs font-semibold text-[#64748B] mb-3">Recent activity</h3>
              {appMessages.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">No messages yet in {app.name}.</p>
              ) : (
                <div className="space-y-2.5">
                  {appMessages.map((msg) => {
                    const link = buildDeepLink(
                      msg.appId,
                      "send_message",
                      msg.contactName,
                      msg.body,
                      undefined,
                      undefined,
                      contacts
                    );
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-3.5 text-sm ${
                          msg.direction === "outgoing"
                            ? "bg-[#EFF6FF] text-[#0F172A]"
                            : "bg-[#F6F8FB] text-[#0F172A]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold">
                            {msg.direction === "outgoing" ? `To ${msg.contactName}` : msg.contactName}
                          </span>
                          <span className="text-[11px] text-[#64748B]">
                            {formatRelativeTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="leading-relaxed">{msg.body}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1 capitalize">
                            <Check className="w-3 h-3 text-[#15803D]" />
                            {msg.status}
                          </span>
                          {link.url && msg.direction === "outgoing" && (
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
                            >
                              <span>{link.label}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {app.id === "gmail" && (
            <div>
              <h3 className="text-xs font-semibold text-[#64748B] mb-3">Sent emails</h3>
              <div className="space-y-2.5">
                {phone.emails.map((email) => (
                  <div key={email.id} className="rounded-xl bg-[#F6F8FB] p-3.5 text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">To: {email.to}</span>
                      <span className="text-[11px] text-[#64748B]">
                        {formatRelativeTime(email.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#334155] mt-1">{email.subject}</p>
                    <p className="text-xs text-[#64748B] mt-1">{email.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {app.id === "reminders" && (
            <div>
              <h3 className="text-xs font-semibold text-[#64748B] mb-3">Reminders list</h3>
              <div className="divide-y divide-[#F1F5F9]">
                {phone.reminders.map((rem) => (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => onToggleReminder(rem.id)}
                    className="w-full py-3 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                        rem.done
                          ? "bg-[#2563EB] border-[#2563EB] text-white"
                          : "border-[#CBD5E1]"
                      }`}
                    >
                      {rem.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                    <div>
                      <p className={`text-sm ${rem.done ? "line-through text-[#94A3B8]" : "text-[#0F172A]"}`}>
                        {rem.title}
                      </p>
                      <p className="text-xs text-[#64748B]">{rem.when}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {app.id === "notes" && (
            <div>
              <h3 className="text-xs font-semibold text-[#64748B] mb-3">Saved notes</h3>
              <div className="space-y-2.5">
                {phone.notes.map((note) => (
                  <div key={note.id} className="rounded-xl bg-[#F6F8FB] p-3.5">
                    <p className="text-sm font-semibold text-[#0F172A]">{note.title}</p>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">{note.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {app.id === "calendar" && (
            <div>
              <h3 className="text-xs font-semibold text-[#64748B] mb-3">Upcoming events</h3>
              <div className="space-y-2.5">
                {phone.events.map((ev) => (
                  <div key={ev.id} className="rounded-xl bg-[#F6F8FB] p-3.5">
                    <p className="text-sm font-semibold text-[#0F172A]">{ev.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {ev.when}
                      {ev.withWho ? ` · with ${ev.withWho}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {app.id === "clock" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-[#64748B] mb-2">Timers</h3>
                {phone.timers.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">No active timers.</p>
                ) : (
                  <div className="space-y-2">
                    {phone.timers.map((t) => (
                      <div key={t.id} className="rounded-xl bg-[#F6F8FB] p-3 flex items-center justify-between">
                        <span className="text-sm text-[#0F172A]">{t.label}</span>
                        <span className="font-mono text-sm tabular-nums text-[#2563EB]">
                          {formatTimerSeconds(t.remainingSeconds)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#64748B] mb-2">Alarms</h3>
                <div className="space-y-2">
                  {phone.alarms.map((a) => (
                    <div key={a.id} className="rounded-xl bg-[#F6F8FB] p-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">{a.time}</p>
                        <p className="text-xs text-[#64748B]">{a.label}</p>
                      </div>
                      <span className="text-xs text-[#475569]">{a.enabled ? "On" : "Off"}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

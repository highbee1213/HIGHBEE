import { Check, ExternalLink, Loader2, X } from "lucide-react";
import type { ActiveExecution } from "../types/assistant";
import { AppIconBadge } from "./AppIcon";

interface ActionExecutionCardProps {
  execution: ActiveExecution;
  onConfirm: () => void;
  onCancel: () => void;
  onDismiss: () => void;
}

export function ActionExecutionCard({
  execution,
  onConfirm,
  onCancel,
  onDismiss,
}: ActionExecutionCardProps) {
  const { plan, currentStepIndex, completed, awaitingConfirmation, deepLinkUrl, deepLinkLabel } = execution;
  const steps = plan.steps.length > 0 ? plan.steps : [`Opening ${plan.appName}`, "Completing action"];

  return (
    <div
      className="anim-rise-in w-full max-w-xl mx-auto mt-6 rounded-2xl bg-white p-5 sm:p-6 shadow-[0_12px_40px_-16px_rgba(15,23,42,0.12)] border border-[#E2E8F0]"
      role="status"
      aria-live="polite"
    >
      {/* Header row: App icon + clean title + dismiss */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <AppIconBadge appId={plan.appId} size="md" />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#0F172A] truncate">
              {plan.appName}
              {plan.recipient ? ` · ${plan.recipient}` : ""}
            </h3>
            <p className="text-xs text-[#64748B] truncate mt-0.5">
              “{execution.rawCommand}”
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close action preview"
          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Preview content block for messages, emails, reminders, notes */}
      {(plan.message || plan.subject || plan.query || plan.when) && (
        <div className="mt-4 rounded-xl bg-[#F6F8FB] px-4 py-3 text-sm text-[#0F172A]">
          {plan.subject && (
            <p className="font-semibold text-[#0F172A] mb-1">{plan.subject}</p>
          )}
          {plan.message && (
            <p className="leading-relaxed text-[#1E293B]">“{plan.message}”</p>
          )}
          {!plan.message && plan.query && (
            <p className="leading-relaxed text-[#1E293B]">{plan.query}</p>
          )}
          {plan.when && (
            <p className="text-xs text-[#64748B] mt-1.5">{plan.when}</p>
          )}
        </div>
      )}

      {/* Ordered animated step progression */}
      <ol className="mt-4 space-y-2.5">
        {steps.map((step, idx) => {
          const isDone = completed || idx < currentStepIndex;
          const isCurrent = !completed && !awaitingConfirmation && idx === currentStepIndex;

          return (
            <li
              key={`${step}-${idx}`}
              className={`flex items-center gap-3 text-sm transition-opacity duration-200 ${
                isDone || isCurrent ? "opacity-100" : "opacity-45"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                  isDone
                    ? "bg-[#E8F8EE] text-[#15803D]"
                    : isCurrent
                      ? "bg-[#EBF2FF] text-[#2563EB]"
                      : "bg-[#F1F5F9] text-[#94A3B8]"
                }`}
              >
                {isDone ? (
                  <Check className="w-3 h-3 stroke-[2.5]" />
                ) : isCurrent ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                )}
              </span>
              <span
                className={
                  isDone
                    ? "text-[#0F172A] font-medium"
                    : isCurrent
                      ? "text-[#1D4ED8] font-medium"
                      : "text-[#64748B]"
                }
              >
                {step}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Spoken reply summary */}
      <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-[#475569] leading-snug">
          {awaitingConfirmation
            ? "Ready to send. Confirm hands-free or tap below."
            : plan.spokenReply}
        </p>

        <div className="flex items-center gap-2 shrink-0">
          {awaitingConfirmation ? (
            <>
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Send now
              </button>
            </>
          ) : (
            deepLinkUrl && (
              <a
                href={deepLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>{deepLinkLabel || `Open ${plan.appName}`}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )
          )}
        </div>
      </div>
    </div>
  );
}

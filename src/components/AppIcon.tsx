import {
  Bell,
  Calendar,
  Camera,
  Clock,
  CloudSun,
  Hash,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Music2,
  Phone,
  Send,
  Settings,
  Sparkles,
  StickyNote,
  Video,
} from "lucide-react";
import type { PhoneAppId } from "../types/assistant";

interface AppIconProps {
  appId: PhoneAppId;
  className?: string;
}

const APP_BADGE_STYLES: Record<PhoneAppId, { bg: string; color: string }> = {
  whatsapp: { bg: "bg-[#E8F8EE]", color: "text-[#15803D]" },
  messages: { bg: "bg-[#EBF2FF]", color: "text-[#2563EB]" },
  telegram: { bg: "bg-[#E6F4FC]", color: "text-[#0284C7]" },
  slack: { bg: "bg-[#F3EEFF]", color: "text-[#6D28D9]" },
  phone: { bg: "bg-[#E7F7F0]", color: "text-[#047857]" },
  gmail: { bg: "bg-[#FDECEC]", color: "text-[#DC2626]" },
  facetime: { bg: "bg-[#E6F7F5]", color: "text-[#0F766E]" },
  calendar: { bg: "bg-[#FFF1EB]", color: "text-[#C2410C]" },
  reminders: { bg: "bg-[#EBF2FF]", color: "text-[#1D4ED8]" },
  notes: { bg: "bg-[#FEF7E0]", color: "text-[#A16207]" },
  clock: { bg: "bg-[#EEF2F6]", color: "text-[#334155]" },
  spotify: { bg: "bg-[#E8F8EE]", color: "text-[#15803D]" },
  maps: { bg: "bg-[#E6F4FC]", color: "text-[#0369A1]" },
  camera: { bg: "bg-[#EEF2F6]", color: "text-[#334155]" },
  settings: { bg: "bg-[#EEF2F6]", color: "text-[#475569]" },
  weather: { bg: "bg-[#E8F6FE]", color: "text-[#0284C7]" },
  system: { bg: "bg-[#EBF2FF]", color: "text-[#2563EB]" },
};

export function AppIconGlyph({ appId, className = "w-5 h-5" }: AppIconProps) {
  switch (appId) {
    case "whatsapp":
      return <MessageCircle className={className} />;
    case "messages":
      return <MessageSquare className={className} />;
    case "telegram":
      return <Send className={className} />;
    case "slack":
      return <Hash className={className} />;
    case "phone":
      return <Phone className={className} />;
    case "gmail":
      return <Mail className={className} />;
    case "facetime":
      return <Video className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "reminders":
      return <Bell className={className} />;
    case "notes":
      return <StickyNote className={className} />;
    case "clock":
      return <Clock className={className} />;
    case "spotify":
      return <Music2 className={className} />;
    case "maps":
      return <MapPin className={className} />;
    case "camera":
      return <Camera className={className} />;
    case "settings":
      return <Settings className={className} />;
    case "weather":
      return <CloudSun className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function AppIconBadge({
  appId,
  size = "md",
}: {
  appId: PhoneAppId;
  size?: "sm" | "md" | "lg";
}) {
  const style = APP_BADGE_STYLES[appId] || APP_BADGE_STYLES.system;
  const dims =
    size === "sm"
      ? "w-8 h-8 rounded-lg"
      : size === "lg"
        ? "w-12 h-12 rounded-2xl"
        : "w-10 h-10 rounded-xl";
  const iconSize =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-6 h-6" : "w-5 h-5";

  return (
    <div
      className={`${dims} ${style.bg} ${style.color} flex items-center justify-center shrink-0 transition-transform duration-200`}
    >
      <AppIconGlyph appId={appId} className={iconSize} />
    </div>
  );
}

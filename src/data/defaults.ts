import type {
  AssistantPreferences,
  ConnectedApp,
  Contact,
  PhoneAppId,
  PhoneState,
  VoiceRoutine,
} from "../types/assistant";

export const DEFAULT_PREFERENCES: AssistantPreferences = {
  ownerName: "",
  wakePhrase: "Hey Highbee",
  backgroundListening: true,
  autoSleepSeconds: 30,
  autoSendAll: true,
  autoOpenNativeApps: true,
  speakReplies: true,
  useGeminiVoice: true,
  voiceName: "Kore",
  playChimes: true,
  keepScreenAwake: true,
};

export const DEFAULT_APPS: ConnectedApp[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    category: "messaging",
    description: "Send voice-dictated chats and replies directly to contacts.",
    accentColor: "#16A34A",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Go to my WhatsApp and text Hosea hi",
      "WhatsApp Maya I'll be there in 10 minutes",
    ],
  },
  {
    id: "messages",
    name: "Messages",
    category: "messaging",
    description: "Default SMS and text messaging with automatic hands-free sending.",
    accentColor: "#2563EB",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Text Sam are we still on for lunch?",
      "Send a message to Elena thanks for the deck",
    ],
  },
  {
    id: "telegram",
    name: "Telegram",
    category: "messaging",
    description: "Quick hands-free messages and updates across Telegram chats.",
    accentColor: "#0284C7",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Send a Telegram to David check the new photos",
      "Open Telegram and message Hosea call me later",
    ],
  },
  {
    id: "slack",
    name: "Slack",
    category: "messaging",
    description: "Post updates and direct messages to teammates without touching the screen.",
    accentColor: "#7C3AED",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Slack Elena the release build is ready",
      "Send a Slack message to David joining in two minutes",
    ],
  },
  {
    id: "phone",
    name: "Phone",
    category: "communication",
    description: "Place hands-free calls to any contact or phone number.",
    accentColor: "#059669",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: ["Call Hosea", "Call Maya Chen"],
  },
  {
    id: "gmail",
    name: "Gmail",
    category: "communication",
    description: "Compose, address, and dispatch emails entirely by voice.",
    accentColor: "#DC2626",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Email David subject Project Update saying we shipped on time",
      "Send an email to Elena I'll send the invoice tonight",
    ],
  },
  {
    id: "facetime",
    name: "FaceTime",
    category: "communication",
    description: "Start audio or video calls hands-free with saved favorites.",
    accentColor: "#0D9488",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: ["FaceTime Maya", "Start a video call with Hosea"],
  },
  {
    id: "calendar",
    name: "Calendar",
    category: "productivity",
    description: "Create meetings, blocks, and schedule checks with natural dates.",
    accentColor: "#EA580C",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Schedule coffee with Hosea tomorrow at 9am",
      "Add a calendar event Design Review Friday at 2pm",
    ],
  },
  {
    id: "reminders",
    name: "Reminders",
    category: "productivity",
    description: "Capture time-based to-dos and daily errands immediately.",
    accentColor: "#2563EB",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: [
      "Remind me to buy groceries at 6pm",
      "Add a reminder to call the dentist tomorrow morning",
    ],
  },
  {
    id: "notes",
    name: "Notes",
    category: "productivity",
    description: "Dictate ideas, checklists, and meeting takeaways on the fly.",
    accentColor: "#CA8A04",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: [
      "Create a note titled Trip Packing with passport and charger",
      "Write down a note to review quarterly goals",
    ],
  },
  {
    id: "clock",
    name: "Clock",
    category: "productivity",
    description: "Real ticking timers and quick alarms controlled by voice.",
    accentColor: "#334155",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: [
      "Set a 5 minute timer",
      "Set an alarm for 7:00 AM titled Morning run",
    ],
  },
  {
    id: "spotify",
    name: "Spotify",
    category: "media",
    description: "Start playlists, switch tracks, and control playback hands-free.",
    accentColor: "#16A34A",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Play calm acoustic music on Spotify",
      "Play my morning focus playlist",
    ],
  },
  {
    id: "maps",
    name: "Maps",
    category: "media",
    description: "Launch turn-by-turn navigation and find nearby places.",
    accentColor: "#0284C7",
    autoSend: true,
    connected: true,
    supportsDeepLink: true,
    exampleCommands: [
      "Navigate to the nearest coffee shop",
      "Open Maps and give me directions to the airport",
    ],
  },
  {
    id: "settings",
    name: "System Settings",
    category: "system",
    description: "Toggle Wi-Fi, Bluetooth, Do Not Disturb, Flashlight, brightness, and volume.",
    accentColor: "#475569",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: [
      "Turn on Do Not Disturb",
      "Turn on the flashlight",
      "Set brightness to 40 percent",
    ],
  },
  {
    id: "camera",
    name: "Camera",
    category: "media",
    description: "Open the camera instantly for quick photos or video.",
    accentColor: "#475569",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: ["Open the camera"],
  },
  {
    id: "weather",
    name: "Weather",
    category: "system",
    description: "Ask for quick forecasts and weather checks.",
    accentColor: "#0EA5E9",
    autoSend: true,
    connected: true,
    supportsDeepLink: false,
    exampleCommands: ["What's the weather like today?"],
  },
];

export const DEFAULT_CONTACTS: Contact[] = [];

export const DEFAULT_ROUTINES: VoiceRoutine[] = [
  {
    id: "r-focus",
    name: "Focus mode",
    phrase: "Focus mode",
    summary: "Enables Do Not Disturb, sets a 25 minute timer, and plays ambient focus music.",
    commands: [
      "Turn on Do Not Disturb",
      "Set a 25 minute timer",
      "Play calm instrumental focus music on Spotify",
    ],
  },
  {
    id: "r-heading-home",
    name: "Heading home",
    phrase: "On my way home",
    summary: "Messages Maya on WhatsApp and opens directions in Maps.",
    commands: [
      "Go to my WhatsApp and text Maya I'm heading home now",
      "Navigate home in Maps",
    ],
  },
  {
    id: "r-morning",
    name: "Good morning",
    phrase: "Good morning",
    summary: "Turns off Do Not Disturb, sets brightness to 75%, and adds a coffee check-in note.",
    commands: [
      "Turn off Do Not Disturb",
      "Set brightness to 75 percent",
      "Remind me to review today's calendar at 9am",
    ],
  },
];

export const DEFAULT_PHONE_STATE: PhoneState = {
  messages: [],
  emails: [],
  reminders: [],
  notes: [],
  events: [],
  timers: [],
  alarms: [],
  device: {
    wifi: true,
    bluetooth: true,
    dnd: false,
    flashlight: false,
    airplane: false,
    brightness: 72,
    volume: 64,
    nowPlaying: {
      track: "Nothing playing",
      artist: "Say a song or playlist name",
      playing: false,
    },
    lastDestination: null,
  },
};

export const QUICK_VOICE_PROMPTS = [
  "Go to my WhatsApp and text Hosea hi",
  "Turn on Do Not Disturb",
  "Set a 5 minute timer",
  "Remind me to buy milk at 6pm",
  "Email David subject Check-in saying running 5 minutes late",
  "Call Maya Chen",
];

export function matchContact(name: string | undefined, contacts: Contact[]): Contact | undefined {
  if (!name) return undefined;
  const target = name.trim().toLowerCase();
  if (!target) return undefined;

  return (
    contacts.find((c) => c.name.toLowerCase() === target) ||
    contacts.find((c) => c.name.toLowerCase().startsWith(target)) ||
    contacts.find((c) => target.includes(c.name.toLowerCase().split(" ")[0]))
  );
}

export function buildDeepLink(
  appId: PhoneAppId,
  intent: string,
  recipientName: string | undefined,
  message: string | undefined,
  subject: string | undefined,
  query: string | undefined,
  contacts: Contact[]
): { url?: string; label?: string } {
  const contact = matchContact(recipientName, contacts);
  const digits = contact?.phone.replace(/[^\d]/g, "") || "";
  const encodedMsg = encodeURIComponent(message || "");

  if (appId === "whatsapp" && (intent === "send_message" || intent === "open_app")) {
    const url = digits
      ? `https://wa.me/${digits}?text=${encodedMsg}`
      : `https://wa.me/?text=${encodedMsg}`;
    return { url, label: "Open in WhatsApp" };
  }

  if (appId === "messages" && intent === "send_message") {
    return {
      url: `sms:${digits}${encodedMsg ? `?body=${encodedMsg}` : ""}`,
      label: "Open in Messages",
    };
  }

  if (appId === "telegram" && intent === "send_message") {
    return {
      url: `https://t.me/share/url?url=&text=${encodedMsg}`,
      label: "Open in Telegram",
    };
  }

  if (appId === "gmail" && intent === "send_email") {
    const to = encodeURIComponent(contact?.email || recipientName || "");
    const sub = encodeURIComponent(subject || "");
    return {
      url: `mailto:${to}?subject=${sub}&body=${encodedMsg}`,
      label: "Open in Mail",
    };
  }

  if ((appId === "phone" || appId === "facetime") && intent === "make_call" && digits) {
    return {
      url: appId === "facetime" ? `facetime:${contact?.phone}` : `tel:${contact?.phone}`,
      label: appId === "facetime" ? "Start FaceTime" : "Dial number",
    };
  }

  if (appId === "maps" && (intent === "navigate" || query)) {
    return {
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || message || "coffee shop")}`,
      label: "Open in Maps",
    };
  }

  if (appId === "spotify" && (intent === "play_music" || query)) {
    return {
      url: `https://open.spotify.com/search/${encodeURIComponent(query || "focus")}`,
      label: "Open in Spotify",
    };
  }

  return {};
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export type AssistantPhase =
  | "sleeping"
  | "standby"
  | "awake"
  | "thinking"
  | "executing"
  | "speaking";

export type AppCategory = "messaging" | "communication" | "productivity" | "media" | "system";

export type PhoneAppId =
  | "whatsapp"
  | "messages"
  | "telegram"
  | "slack"
  | "phone"
  | "gmail"
  | "facetime"
  | "calendar"
  | "reminders"
  | "notes"
  | "clock"
  | "spotify"
  | "maps"
  | "camera"
  | "settings"
  | "weather"
  | "system";

export type CommandIntent =
  | "send_message"
  | "make_call"
  | "send_email"
  | "create_reminder"
  | "create_note"
  | "create_event"
  | "set_timer"
  | "set_alarm"
  | "play_music"
  | "navigate"
  | "open_app"
  | "toggle_setting"
  | "run_routine"
  | "go_to_sleep"
  | "general_answer";

export interface ConnectedApp {
  id: PhoneAppId;
  name: string;
  category: AppCategory;
  description: string;
  accentColor: string;
  autoSend: boolean;
  connected: boolean;
  exampleCommands: string[];
  supportsDeepLink: boolean;
}

export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  email: string;
  preferredApp: PhoneAppId;
}

export interface MessageRecord {
  id: string;
  appId: PhoneAppId;
  contactName: string;
  direction: "outgoing" | "incoming";
  body: string;
  timestamp: string;
  status: "sent" | "delivered" | "queued";
}

export interface EmailRecord {
  id: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
  status: "sent" | "draft";
}

export interface ReminderItem {
  id: string;
  title: string;
  when: string;
  done: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  when: string;
  withWho?: string;
}

export interface TimerItem {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
}

export interface AlarmItem {
  id: string;
  label: string;
  time: string;
  enabled: boolean;
}

export interface DeviceSettingsState {
  wifi: boolean;
  bluetooth: boolean;
  dnd: boolean;
  flashlight: boolean;
  airplane: boolean;
  brightness: number;
  volume: number;
  nowPlaying: {
    track: string;
    artist: string;
    playing: boolean;
  };
  lastDestination: string | null;
}

export interface SubActionPlan {
  intent: string;
  appId: string;
  appName: string;
  recipient?: string;
  subject?: string;
  message?: string;
  when?: string;
  durationSeconds?: number;
  settingKey?: string;
  settingValue?: string;
  query?: string;
}

export interface ActionPlan {
  understood: boolean;
  intent: CommandIntent;
  appId: PhoneAppId;
  appName: string;
  recipient?: string;
  subject?: string;
  message?: string;
  when?: string;
  durationSeconds?: number;
  settingKey?: "wifi" | "bluetooth" | "dnd" | "flashlight" | "brightness" | "volume" | "airplane" | "";
  settingValue?: string;
  query?: string;
  spokenReply: string;
  steps: string[];
  shouldAutoSend: boolean;
  additionalActions?: SubActionPlan[];
}

export interface CommandLogEntry {
  id: string;
  rawCommand: string;
  timestamp: string;
  plan: ActionPlan;
  status: "completed" | "pending_confirmation" | "error";
  deepLinkUrl?: string;
  deepLinkLabel?: string;
  errorMessage?: string;
}

export interface VoiceRoutine {
  id: string;
  name: string;
  phrase: string;
  summary: string;
  commands: string[];
}

export interface AssistantPreferences {
  ownerName: string;
  wakePhrase: string;
  backgroundListening: boolean;
  autoSleepSeconds: number;
  autoSendAll: boolean;
  autoOpenNativeApps: boolean;
  speakReplies: boolean;
  useGeminiVoice: boolean;
  voiceName: "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";
  playChimes: boolean;
  keepScreenAwake: boolean;
}

export interface PhoneState {
  messages: MessageRecord[];
  emails: EmailRecord[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  events: CalendarEventItem[];
  timers: TimerItem[];
  alarms: AlarmItem[];
  device: DeviceSettingsState;
}

export interface ActiveExecution {
  entryId: string;
  rawCommand: string;
  plan: ActionPlan;
  currentStepIndex: number;
  totalSteps: number;
  completed: boolean;
  awaitingConfirmation: boolean;
  deepLinkUrl?: string;
  deepLinkLabel?: string;
}

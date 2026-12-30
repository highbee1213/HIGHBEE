import { useState } from "react";
import { ChevronRight, Play, Plus, Trash2, UserPlus } from "lucide-react";
import type {
  AppCategory,
  ConnectedApp,
  Contact,
  PhoneAppId,
  VoiceRoutine,
} from "../types/assistant";
import { AppIconBadge } from "./AppIcon";

interface AppsHubViewProps {
  apps: ConnectedApp[];
  contacts: Contact[];
  routines: VoiceRoutine[];
  onSelectApp: (app: ConnectedApp) => void;
  onToggleAppAutoSend: (appId: PhoneAppId) => void;
  onAddContact: (contact: Omit<Contact, "id">) => void;
  onDeleteContact: (id: string) => void;
  onRunCommand: (command: string) => void;
  onRunRoutine: (routine: VoiceRoutine) => void;
  onAddRoutine: (routine: Omit<VoiceRoutine, "id">) => void;
  onDeleteRoutine: (id: string) => void;
}

type HubTab = "apps" | "contacts" | "routines";

export function AppsHubView({
  apps,
  contacts,
  routines,
  onSelectApp,
  onToggleAppAutoSend,
  onAddContact,
  onDeleteContact,
  onRunCommand,
  onRunRoutine,
  onAddRoutine,
  onDeleteRoutine,
}: AppsHubViewProps) {
  const [tab, setTab] = useState<HubTab>("apps");
  const [category, setCategory] = useState<"all" | AppCategory>("all");

  // Contact form state
  const [showContactForm, setShowContactForm] = useState(false);
  const [cName, setCName] = useState("");
  const [cRelation, setCRelation] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cApp, setCApp] = useState<PhoneAppId>("whatsapp");

  // Routine form state
  const [showRoutineForm, setShowRoutineForm] = useState(false);
  const [rName, setRName] = useState("");
  const [rPhrase, setRPhrase] = useState("");
  const [rCommands, setRCommands] = useState("");
  const [importNote, setImportNote] = useState<string | null>(null);

  const contactPickerSupported =
    typeof navigator !== "undefined" &&
    "contacts" in navigator &&
    "ContactsManager" in window;

  const handleImportFromPhone = async () => {
    setImportNote(null);
    const nav = navigator as unknown as {
      contacts?: {
        select: (
          props: string[],
          opts?: { multiple?: boolean }
        ) => Promise<Array<{ name?: string[]; tel?: string[]; email?: string[] }>>;
      };
    };
    if (!nav.contacts?.select) {
      setImportNote(
        "Direct phone contact import works in Chrome on Android. On iPhone or desktop, add your real contacts manually with the button beside this."
      );
      return;
    }
    try {
      const picked = await nav.contacts.select(["name", "tel", "email"], {
        multiple: true,
      });
      if (!picked || picked.length === 0) return;
      for (const person of picked) {
        const name = person.name?.[0]?.trim();
        if (!name) continue;
        onAddContact({
          name,
          relation: "Phone contact",
          phone: person.tel?.[0]?.trim() || "",
          email: person.email?.[0]?.trim() || "",
          preferredApp: "whatsapp",
        });
      }
      setImportNote(`Imported ${picked.length} contact${picked.length === 1 ? "" : "s"} from your phone.`);
    } catch {
      setImportNote("Contact import was canceled or unavailable.");
    }
  };

  const filteredApps =
    category === "all" ? apps : apps.filter((a) => a.category === category);

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    onAddContact({
      name: cName.trim(),
      relation: cRelation.trim() || "Contact",
      phone: cPhone.trim(),
      email: cEmail.trim(),
      preferredApp: cApp,
    });
    setCName("");
    setCRelation("");
    setCPhone("");
    setCEmail("");
    setCApp("whatsapp");
    setShowContactForm(false);
  };

  const handleCreateRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = rCommands
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (!rName.trim() || !rPhrase.trim() || lines.length === 0) return;
    onAddRoutine({
      name: rName.trim(),
      phrase: rPhrase.trim(),
      summary: lines.join(" → "),
      commands: lines,
    });
    setRName("");
    setRPhrase("");
    setRCommands("");
    setShowRoutineForm(false);
  };

  return (
    <div className="anim-rise-in space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A]">
            Connected phone apps
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Control auto-send permissions, saved contacts, and multi-app voice routines.
          </p>
        </div>

        {/* Segmented sub-navigation */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#EDF1F7] rounded-xl self-start">
          {(["apps", "contacts", "routines"] as HubTab[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                tab === item
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* APPS TAB */}
      {tab === "apps" && (
        <div className="space-y-5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(["all", "messaging", "communication", "productivity", "media", "system"] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat
                      ? "bg-[#0F172A] text-white"
                      : "bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredApps.map((app) => (
              <div
                key={app.id}
                className="group rounded-2xl bg-white border border-[#E2E8F0] p-5 flex flex-col justify-between hover:border-[#CBD5E1] hover:shadow-[0_10px_30px_-18px_rgba(15,23,42,0.16)] transition-all duration-200"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectApp(app)}
                      className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <AppIconBadge appId={app.id} size="md" />
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold text-[#0F172A] truncate group-hover:text-[#2563EB] transition-colors">
                          {app.name}
                        </h3>
                        <p className="text-xs text-[#64748B] capitalize">{app.category}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={app.autoSend}
                      aria-label={`Auto-send for ${app.name}`}
                      onClick={() => onToggleAppAutoSend(app.id)}
                      className={`relative w-10 h-6 rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
                        app.autoSend ? "bg-[#2563EB]" : "bg-[#CBD5E1]"
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          app.autoSend ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <p className="mt-3.5 text-xs text-[#475569] leading-relaxed">
                    {app.description}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#64748B]">
                    {app.autoSend ? "Auto-send enabled" : "Asks before sending"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectApp(app)}
                    className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Open</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTACTS TAB */}
      {tab === "contacts" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#64748B]">
              Add your real WhatsApp numbers and emails so Highbee opens the exact chat on your own phone.
            </p>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={handleImportFromPhone}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-[#BFDBFE] text-[#0F172A] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{contactPickerSupported ? "Import from my phone" : "Import contacts"}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowContactForm((v) => !v)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add contact</span>
              </button>
            </div>
          </div>

          {importNote && (
            <p className="rounded-xl bg-[#EFF6FF] text-[#1E40AF] px-4 py-2.5 text-xs">
              {importNote}
            </p>
          )}

          {showContactForm && (
            <form
              onSubmit={handleCreateContact}
              className="anim-rise-in rounded-2xl bg-white border border-[#E2E8F0] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Name (e.g. Hosea)"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <input
                type="text"
                placeholder="Relation"
                value={cRelation}
                onChange={(e) => setCRelation(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <input
                type="tel"
                placeholder="WhatsApp / Phone (+234...)"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <input
                type="email"
                placeholder="Email address"
                value={cEmail}
                onChange={(e) => setCEmail(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <div className="flex items-center gap-2">
                <select
                  value={cApp}
                  onChange={(e) => setCApp(e.target.value as PhoneAppId)}
                  aria-label="Preferred messaging app"
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="messages">Messages</option>
                  <option value="telegram">Telegram</option>
                  <option value="slack">Slack</option>
                  <option value="gmail">Gmail</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="rounded-2xl bg-white border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
            {contacts.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#0F172A]">No personal contacts added yet</p>
                <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
                  Import contacts from your phone or add your real contacts (with country code, e.g. Hosea&apos;s WhatsApp number) so Highbee messages your actual people — never sample numbers.
                </p>
              </div>
            ) : (
              contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold text-sm flex items-center justify-center shrink-0">
                      {contact.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {contact.name}
                      </p>
                      <p className="text-xs text-[#64748B] truncate mt-0.5">
                        {contact.relation}
                        {contact.phone ? ` · ${contact.phone}` : " · No number saved yet"}
                        {contact.email ? ` · ${contact.email}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onRunCommand(
                          `Go to my ${contact.preferredApp === "whatsapp" ? "WhatsApp" : contact.preferredApp} and text ${contact.name} hi`
                        )
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Say hi
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`Remove ${contact.name}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FDECEC]/60 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ROUTINES TAB */}
      {tab === "routines" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-[#64748B]">
              Chain multiple phone actions together behind one natural spoken phrase.
            </p>
            <button
              type="button"
              onClick={() => setShowRoutineForm((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New routine</span>
            </button>
          </div>

          {showRoutineForm && (
            <form
              onSubmit={handleCreateRoutine}
              className="anim-rise-in rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Routine name (e.g. Evening wind down)"
                  value={rName}
                  onChange={(e) => setRName(e.target.value)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Trigger phrase (e.g. Wind down)"
                  value={rPhrase}
                  onChange={(e) => setRPhrase(e.target.value)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder={"One command per line:\nTurn on Do Not Disturb\nSet brightness to 30 percent"}
                value={rCommands}
                onChange={(e) => setRCommands(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F8FB] border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRoutineForm(false)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer"
                >
                  Save routine
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {routines.map((routine) => (
              <div
                key={routine.id}
                className="rounded-2xl bg-white border border-[#E2E8F0] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-[#0F172A]">{routine.name}</h3>
                    <button
                      type="button"
                      onClick={() => onDeleteRoutine(routine.id)}
                      aria-label={`Delete ${routine.name}`}
                      className="text-[#94A3B8] hover:text-[#DC2626] p-1 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs font-medium text-[#2563EB] mt-1">
                    Say “{routine.phrase}”
                  </p>
                  <p className="text-xs text-[#475569] mt-2.5 leading-relaxed">
                    {routine.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRunRoutine(routine)}
                  className="mt-4 w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6F8FB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run routine</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

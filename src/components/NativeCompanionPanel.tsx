import { useEffect, useState } from "react";
import { Check, Copy, Download, Smartphone } from "lucide-react";

interface CompanionFile {
  filename: string;
  targetPath: string;
  label: string;
  description: string;
  content: string;
}

export function NativeCompanionPanel() {
  const [files, setFiles] = useState<CompanionFile[]>([]);
  const [selectedName, setSelectedName] = useState<string>("HighbeeAccessibilityService.kt");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedName, setCopiedName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch("/api/android-companion/files");
        const data = (await resp.json()) as { files?: CompanionFile[]; error?: string };
        if (!resp.ok || !data.files) {
          throw new Error(data.error || "Unable to load companion source files.");
        }
        if (!cancelled) {
          setFiles(data.files);
          if (data.files.length > 0) {
            setSelectedName(data.files[0].filename);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load companion files.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = files.find((f) => f.filename === selectedName) || files[0] || null;

  const handleCopy = async (file: CompanionFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedName(file.filename);
      window.setTimeout(() => setCopiedName(null), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownload = (file: CompanionFile) => {
    const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    const combined = files
      .map(
        (f) =>
          `================================================================\nFILE: ${f.targetPath}\n================================================================\n${f.content}\n`
      )
      .join("\n");
    const blob = new Blob([combined], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "highbee-android-companion.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Native Android &amp; iOS Projects
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed max-w-xl">
              Download the standalone Kotlin + Jetpack Compose Android project and native Swift + SwiftUI
              iOS/iPadOS project (<span className="font-mono">com.highbeenetrox.highbee</span>) created by{" "}
              <strong>Lukman Ibrahim Olayiwola</strong>, founder of <strong>HIGHBEENETROX Innovation</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <a
            href="/api/android-companion/download-project"
            download="highbee-android-app.zip"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Android (.zip)</span>
          </a>
          <a
            href="/api/ios-companion/download-project"
            download="highbee-ios-app.zip"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>iOS / iPad (.zip)</span>
          </a>
          {files.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAll}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6F8FB] hover:bg-[#EDF1F7] text-[#0F172A] border border-[#E2E8F0] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save text bundle</span>
            </button>
          )}
        </div>
      </div>

      {/* Required OS permissions summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        {[
          { title: "Accessibility Service", note: "Confirmed auto-send in WhatsApp & SMS" },
          { title: "Foreground Microphone", note: "Always-on Hey Highbee with Wake/Stop" },
          { title: "Device Contacts", note: "Reads real Android contacts & emails" },
          { title: "HTTPS Backend", note: "No API keys or localhost inside APK" },
        ].map((perm) => (
          <div key={perm.title} className="rounded-xl bg-[#F6F8FB] p-3">
            <p className="font-semibold text-[#0F172A]">{perm.title}</p>
            <p className="text-[#64748B] mt-0.5">{perm.note}</p>
          </div>
        ))}
      </div>

      {loading && (
        <p className="text-xs text-[#64748B] py-4">Loading native Android companion files...</p>
      )}
      {error && (
        <p className="rounded-xl bg-[#FDECEC] text-[#991B1B] px-4 py-2.5 text-xs">{error}</p>
      )}

      {!loading && files.length > 0 && (
        <div className="space-y-3">
          {/* File selector tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {files.map((file) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedName(file.filename)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected?.filename === file.filename
                    ? "bg-[#0F172A] text-white"
                    : "bg-[#F6F8FB] text-[#475569] hover:text-[#0F172A] hover:bg-[#EDF1F7]"
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          {selected && (
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-3 bg-[#F6F8FB] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A] truncate">
                    {selected.label} ·{" "}
                    <span className="font-mono font-normal text-[#64748B]">
                      {selected.targetPath}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{selected.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(selected)}
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-xs font-medium text-[#0F172A] transition-colors cursor-pointer"
                  >
                    {copiedName === selected.filename ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(selected)}
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] text-xs font-medium text-[#0F172A] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>

              <pre className="p-4 text-[12px] leading-relaxed font-mono text-[#1E293B] bg-white overflow-x-auto max-h-[320px] overflow-y-auto">
                <code>{selected.content}</code>
              </pre>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-[#64748B] leading-relaxed">
        Direct downloads include the Android Gradle project (<span className="font-mono">android-app/</span> with
        universal app discovery, explicit-confirmation Accessibility, opt-in Notification Listener, unit tests, and
        Google Play release pack) and the native iOS/iPadOS SwiftUI project (<span className="font-mono">ios-app/</span> with
        Siri App Intents, Speech, Contacts, XCTest suite, and App Store pack). No GitHub account is required to
        download or inspect either project. View the{" "}
        <a
          href="/privacy"
          className="text-[#2563EB] hover:underline font-medium"
        >
          HIGHBEE Privacy Policy
        </a>
        .
      </p>
    </section>
  );
}

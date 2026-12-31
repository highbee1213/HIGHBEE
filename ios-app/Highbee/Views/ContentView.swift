import SwiftUI

struct ContentView: View {
    @EnvironmentObject var store: HighbeePreferencesStore
    @EnvironmentObject var contacts: ContactsService
    @EnvironmentObject var speech: SpeechAndAudioService

    @State private var phase: AssistantPhase = .standby
    @State private var lastReply: String?
    @State private var lastTimingText: String?
    @State private var errorMessage: String?
    @State private var commandInput: String = ""
    @State private var pendingDraft: PendingMessageDraft?
    @State private var apps: [SupportedIOSApp] = []
    @State private var serverOnline: String = "Checking..."

    private let api = HighbeeApiClient()

    var body: some View {
        TabView {
            assistantTab
                .tabItem { Label("Assistant", systemImage: "waveform") }
            appsTab
                .tabItem { Label("Apps", systemImage: "square.grid.2x2") }
            historyTab
                .tabItem { Label("History", systemImage: "clock") }
            settingsTab
                .tabItem { Label("Settings", systemImage: "gearshape") }
        }
        .onAppear {
            contacts.refreshStatusAndLoad()
            speech.refreshPermissions()
            apps = AppDiscoveryAndHandoff.supportedApps()
            Task { await refreshServerHealth() }
        }
    }

    private var assistantTab: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    HighbeeOrbView(phase: speech.isListening ? .awake : phase) {
                        if speech.isListening {
                            speech.stopListening()
                            phase = .standby
                        } else {
                            speech.requestPermissions()
                            phase = .awake
                            speech.startListening { finalText in
                                Task { await runCommand(finalText) }
                            }
                        }
                    }

                    if !speech.transcript.isEmpty {
                        Text("\"\(speech.transcript)\"")
                            .font(.body.weight(.medium))
                            .foregroundStyle(.blue)
                            .multilineTextAlignment(.center)
                    }

                    if let reply = lastReply {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(reply)
                                .font(.subheadline)
                            if let timing = lastTimingText {
                                Text(timing)
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color(.secondarySystemBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }

                    if let err = errorMessage {
                        Text(err)
                            .font(.caption)
                            .foregroundStyle(.red)
                    }

                    if let draft = pendingDraft {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Confirm before opening \(draft.plan.appName)")
                                .font(.headline)
                            Text("To: \(draft.resolvedName) \(draft.resolvedPhone.isEmpty ? "" : "(\(draft.resolvedPhone))")")
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                            Text("\"\(draft.plan.message)\"")
                                .padding(10)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color(.systemBackground))
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            HStack {
                                Button("Open \(draft.plan.appName)") {
                                    if draft.plan.appId == "whatsapp" {
                                        _ = AppDiscoveryAndHandoff.openWhatsApp(phone: draft.resolvedPhone, message: draft.plan.message)
                                    } else {
                                        _ = AppDiscoveryAndHandoff.openSMS(phone: draft.resolvedPhone, message: draft.plan.message)
                                    }
                                    pendingDraft = nil
                                }
                                .buttonStyle(.borderedProminent)
                                Button("Cancel", role: .cancel) {
                                    pendingDraft = nil
                                }
                            }
                        }
                        .padding()
                        .background(Color.blue.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                    }

                    HStack(spacing: 10) {
                        TextField("Ask HIGHBEE anything...", text: $commandInput)
                            .textFieldStyle(.roundedBorder)
                        Button("Send") {
                            let text = commandInput
                            commandInput = ""
                            Task { await runCommand(text) }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(commandInput.trimmingCharacters(in: .whitespaces).isEmpty)
                    }
                }
                .padding()
                .frame(maxWidth: 680)
                .frame(maxWidth: .infinity)
            }
            .navigationTitle("HIGHBEE")
        }
    }

    private var appsTab: some View {
        NavigationStack {
            List {
                Section("Supported iPhone & iPad Apps") {
                    ForEach(apps) { app in
                        HStack {
                            VStack(alignment: .leading) {
                                Text(app.name).font(.headline)
                                Text("\(app.category) · \(app.available ? "Available" : "Not detected")")
                                    .font(.caption)
                                    .foregroundStyle(app.available ? .green : .secondary)
                            }
                            Spacer()
                            if app.available {
                                Button("Open") {
                                    _ = AppDiscoveryAndHandoff.openByAppQuery(app.name)
                                }
                                .buttonStyle(.bordered)
                            }
                        }
                    }
                }
                Section("Contacts (\(contacts.contacts.count))") {
                    if !contacts.authorized {
                        Button("Allow Contacts Access") {
                            contacts.requestAccess()
                        }
                    }
                    ForEach(contacts.contacts.prefix(30)) { c in
                        HStack {
                            VStack(alignment: .leading) {
                                Text(c.name)
                                Text(c.phone.isEmpty ? c.email : c.phone)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                            Button("Draft") {
                                Task { await runCommand("WhatsApp \(c.name) hi") }
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                }
            }
            .navigationTitle("Apps & Contacts")
        }
    }

    private var historyTab: some View {
        NavigationStack {
            List {
                ForEach(store.history) { entry in
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\"\(entry.rawCommand)\"").font(.headline)
                        Text(entry.spokenReply).font(.subheadline).foregroundStyle(.secondary)
                        Text("\(entry.appName) · \(entry.route) · \(Int(entry.timingMs)) ms")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle("History")
            .toolbar {
                if !store.history.isEmpty {
                    Button("Clear", role: .destructive) { store.clearHistory() }
                }
            }
        }
    }

    private var settingsTab: some View {
        NavigationStack {
            Form {
                Section("Profile & Appearance") {
                    TextField("Your name", text: $store.preferences.ownerName)
                    Picker("Theme", selection: $store.preferences.themeMode) {
                        ForEach(HighbeeThemeMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                }
                Section("Voice & Safety") {
                    TextField("Wake phrase (in-app)", text: $store.preferences.wakePhrase)
                    Toggle("Require confirmation before messaging", isOn: $store.preferences.requireMessageConfirmation)
                    Toggle("Speak replies aloud", isOn: $store.preferences.speakReplies)
                    Toggle("Natural studio voice", isOn: $store.preferences.useStudioVoice)
                    Picker("Voice", selection: $store.preferences.voice) {
                        ForEach(HighbeeVoice.allCases) { v in
                            Text("\(v.rawValue) · \(v.note)").tag(v)
                        }
                    }
                }
                Section("Permissions & Siri") {
                    LabeledContent("Microphone", value: speech.micAuthorized ? "Granted" : "Not granted")
                    LabeledContent("Speech Recognition", value: speech.speechAuthorized ? "Granted" : "Not granted")
                    LabeledContent("Contacts", value: contacts.authorized ? "Granted" : "Not granted")
                    Text("iOS does not permit Android AccessibilityService or unrestricted background listening. Use \"Hey Siri, ask HIGHBEE\" via App Intents.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Section("Backend (HTTPS Only)") {
                    LabeledContent("Status", value: serverOnline)
                    TextField("HTTPS Backend URL", text: $store.preferences.serverURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Button("Test Connection") {
                        Task { await refreshServerHealth() }
                    }
                }
                Section("About") {
                    Text("HIGHBEE v1.0.0 · Bundle: com.highbeenetrox.highbee")
                        .font(.caption)
                    Text("Created by Lukman Ibrahim Olayiwola · HIGHBEENETROX Innovation")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Settings")
        }
    }

    private func refreshServerHealth() async {
        let ok = await api.checkHealth(baseURL: store.preferences.serverURL)
        serverOnline = ok ? "Connected (HTTPS)" : "Unreachable"
    }

    private func runCommand(_ raw: String) async {
        let started = Date()
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        errorMessage = nil
        phase = .thinking

        if let local = LocalCommandRouter.tryRoute(trimmed) {
            let ms = Date().timeIntervalSince(started) * 1000
            executePlan(raw: trimmed, plan: local, route: "on_device", timingMs: ms)
            return
        }

        do {
            let resp = try await api.sendCommand(
                baseURL: store.preferences.serverURL,
                command: trimmed,
                contacts: contacts.contacts,
                requireConfirmation: store.preferences.requireMessageConfirmation
            )
            let ms = resp.timingMs ?? (Date().timeIntervalSince(started) * 1000)
            executePlan(raw: trimmed, plan: resp.plan, route: resp.route ?? "ai_model", timingMs: ms)
        } catch {
            errorMessage = "Could not reach HIGHBEE server. Try again when online."
            phase = .standby
        }
    }

    private func executePlan(raw: String, plan: ActionPlan, route: String, timingMs: Double) {
        if plan.intent == "go_to_sleep" {
            lastReply = plan.spokenReply
            lastTimingText = "\(route) · \(Int(timingMs)) ms"
            phase = .sleeping
            return
        }

        if plan.intent == "send_message" {
            let match = contacts.matchUnique(name: plan.recipient)
            pendingDraft = PendingMessageDraft(
                rawCommand: raw,
                plan: plan,
                resolvedName: match?.name ?? plan.recipient,
                resolvedPhone: match?.phone ?? ""
            )
            lastReply = "Review recipient and message before opening \(plan.appName)."
            lastTimingText = "\(route) · \(Int(timingMs)) ms"
            phase = .awake
            return
        }

        switch plan.intent {
        case "make_call":
            let match = contacts.matchUnique(name: plan.recipient)
            _ = AppDiscoveryAndHandoff.openDialer(phone: match?.phone ?? "")
        case "send_email":
            let match = contacts.matchUnique(name: plan.recipient)
            _ = AppDiscoveryAndHandoff.openEmail(to: match?.email ?? plan.recipient, subject: plan.subject, body: plan.message)
        case "navigate":
            _ = AppDiscoveryAndHandoff.openMaps(destination: plan.query.isEmpty ? plan.message : plan.query)
        case "play_music":
            _ = AppDiscoveryAndHandoff.openSpotify(query: plan.query.isEmpty ? plan.message : plan.query)
        case "web_search":
            _ = AppDiscoveryAndHandoff.openWebSearch(query: plan.query)
        case "open_app":
            _ = AppDiscoveryAndHandoff.openByAppQuery(plan.query.isEmpty ? plan.appName : plan.query)
        default:
            break
        }

        lastReply = plan.spokenReply
        lastTimingText = "\(route) · \(Int(timingMs)) ms"
        store.appendHistory(CommandLogEntry(
            rawCommand: raw,
            appName: plan.appName,
            spokenReply: plan.spokenReply,
            status: "completed",
            route: route,
            timingMs: timingMs
        ))
        speak(plan.spokenReply)
    }

    private func speak(_ text: String) {
        guard store.preferences.speakReplies, !text.isEmpty else {
            phase = .standby
            return
        }
        phase = .speaking
        let done = { phase = .standby }
        if store.preferences.useStudioVoice {
            Task {
                if let wav = await api.synthesizeSpeech(
                    baseURL: store.preferences.serverURL,
                    text: text,
                    voice: store.preferences.voice
                ) {
                    speech.playWavData(wav, completion: done)
                } else {
                    speech.speakFallback(text, completion: done)
                }
            }
        } else {
            speech.speakFallback(text, completion: done)
        }
    }
}

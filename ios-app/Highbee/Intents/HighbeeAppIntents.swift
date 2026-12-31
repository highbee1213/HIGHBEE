import AppIntents
import Foundation

/// Native iOS Siri & Shortcuts integration for HIGHBEE.
/// Lets users say "Hey Siri, ask HIGHBEE" or add HIGHBEE actions to Shortcuts.
struct AskHighbeeIntent: AppIntent {
    static var title: LocalizedStringResource = "Ask HIGHBEE"
    static var description = IntentDescription("Run a natural-language command through HIGHBEE.")
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Command")
    var command: String

    func perform() async throws -> some IntentResult & ProvidesDialog {
        if let local = LocalCommandRouter.tryRoute(command) {
            return .result(dialog: IntentDialog(stringLiteral: local.spokenReply))
        }
        let client = HighbeeApiClient()
        let response = try await client.sendCommand(
            baseURL: client.defaultBaseURL(),
            command: command,
            contacts: [],
            requireConfirmation: true
        )
        return .result(dialog: IntentDialog(stringLiteral: response.plan.spokenReply))
    }
}

struct OpenAppWithHighbeeIntent: AppIntent {
    static var title: LocalizedStringResource = "Open App with HIGHBEE"
    static var description = IntentDescription("Open a supported app using HIGHBEE.")
    static var openAppWhenRun: Bool = true

    @Parameter(title: "App Name")
    var appName: String

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let opened = AppDiscoveryAndHandoff.openByAppQuery(appName)
        let message = opened ? "Opening \(appName)." : "Could not open \(appName) on this device."
        return .result(dialog: IntentDialog(stringLiteral: message))
    }
}

struct HighbeeShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AskHighbeeIntent(),
            phrases: [
                "Ask \(.applicationName)",
                "Run a command with \(.applicationName)"
            ],
            shortTitle: "Ask HIGHBEE",
            systemImageName: "waveform.circle.fill"
        )
        AppShortcut(
            intent: OpenAppWithHighbeeIntent(),
            phrases: [
                "Open an app with \(.applicationName)"
            ],
            shortTitle: "Open App",
            systemImageName: "square.grid.2x2"
        )
    }
}

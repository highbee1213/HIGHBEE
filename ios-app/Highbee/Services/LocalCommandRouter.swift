import Foundation

/// Sub-10ms on-device fast command router for HIGHBEE iOS.
/// Executes direct app launches, searches, navigation, and sleep immediately
/// without waiting for a network LLM round-trip.
enum LocalCommandRouter {
    static func tryRoute(_ rawCommand: String) -> ActionPlan? {
        let stripped = rawCommand
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(
                of: "^(?i)(?:hey|hi|ok|okay)\\s+(?:highbee|high bee|hi bee|hybee|hibee)[,\\s]*",
                with: "",
                options: .regularExpression
            )
            .trimmingCharacters(in: CharacterSet(charactersIn: ".!? "))

        guard !stripped.isEmpty else { return nil }
        let lower = stripped.lowercased()

        // Multi-step requests go to the backend AI planner
        if lower.range(of: "\\b(and then|and also|then set|and set|and turn|and remind)\\b", options: .regularExpression) != nil {
            return nil
        }

        if ["go to sleep", "sleep", "standby", "stop listening"].contains(lower) {
            return ActionPlan(
                understood: true,
                intent: "go_to_sleep",
                appId: "system",
                appName: "HIGHBEE",
                spokenReply: "Resting now. Tap the orb or invoke Siri anytime.",
                steps: ["Ending active speech session", "Returning to standby"],
                shouldAutoSend: true
            )
        }

        if lower.hasPrefix("navigate to ") || lower.hasPrefix("directions to ") {
            let dest = stripped.replacingOccurrences(of: "^(?i)(navigate|directions)\\s+to\\s+", with: "", options: .regularExpression)
            return ActionPlan(
                understood: true,
                intent: "navigate",
                appId: "maps",
                appName: "Maps",
                query: dest,
                spokenReply: "Opening directions to \(dest).",
                steps: ["Opening Maps", "Routing to \(dest)"],
                shouldAutoSend: true
            )
        }

        if lower.hasPrefix("play ") {
            let q = stripped
                .replacingOccurrences(of: "^(?i)play\\s+(?:my\\s+)?", with: "", options: .regularExpression)
                .replacingOccurrences(of: "(?i)\\s+on\\s+spotify$", with: "", options: .regularExpression)
            return ActionPlan(
                understood: true,
                intent: "play_music",
                appId: "spotify",
                appName: "Spotify",
                query: q,
                spokenReply: "Opening \(q) on Spotify.",
                steps: ["Opening Spotify", "Searching \"\(q)\""],
                shouldAutoSend: true
            )
        }

        if lower.hasPrefix("search for ") || lower.hasPrefix("search ") {
            let q = stripped.replacingOccurrences(of: "^(?i)search\\s+(?:for\\s+)?", with: "", options: .regularExpression)
            return ActionPlan(
                understood: true,
                intent: "web_search",
                appId: "browser",
                appName: "Safari",
                query: q,
                spokenReply: "Searching the web for \(q).",
                steps: ["Opening browser", "Searching \"\(q)\""],
                shouldAutoSend: true
            )
        }

        if lower.hasPrefix("open ") || lower.hasPrefix("launch ") {
            let app = stripped
                .replacingOccurrences(of: "^(?i)(open|launch)\\s+(?:my\\s+|the\\s+)?", with: "", options: .regularExpression)
                .trimmingCharacters(in: .whitespaces)
            if !app.isEmpty && app.split(separator: " ").count <= 3 {
                return ActionPlan(
                    understood: true,
                    intent: "open_app",
                    appId: app.lowercased(),
                    appName: app.capitalized,
                    query: app.lowercased(),
                    spokenReply: "Opening \(app.capitalized).",
                    steps: ["Checking available URL scheme", "Opening \(app.capitalized)"],
                    shouldAutoSend: true
                )
            }
        }

        return nil
    }
}

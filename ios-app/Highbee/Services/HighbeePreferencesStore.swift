import Foundation

final class HighbeePreferencesStore: ObservableObject {
    @Published var preferences: HighbeePreferences {
        didSet { savePrefs() }
    }
    @Published var history: [CommandLogEntry] {
        didSet { saveHistory() }
    }

    private let prefsKey = "highbee_ios_prefs_v1"
    private let historyKey = "highbee_ios_history_v1"

    init() {
        if let data = UserDefaults.standard.data(forKey: prefsKey),
           let decoded = try? JSONDecoder().decode(HighbeePreferences.self, from: data) {
            self.preferences = decoded
        } else {
            self.preferences = HighbeePreferences()
        }

        if let data = UserDefaults.standard.data(forKey: historyKey),
           let decoded = try? JSONDecoder().decode([CommandLogEntry].self, from: data) {
            self.history = decoded
        } else {
            self.history = []
        }
    }

    func appendHistory(_ entry: CommandLogEntry) {
        history = Array(([entry] + history).prefix(80))
    }

    func clearHistory() {
        history = []
    }

    private func savePrefs() {
        if let data = try? JSONEncoder().encode(preferences) {
            UserDefaults.standard.set(data, forKey: prefsKey)
        }
    }

    private func saveHistory() {
        if let data = try? JSONEncoder().encode(history) {
            UserDefaults.standard.set(data, forKey: historyKey)
        }
    }
}

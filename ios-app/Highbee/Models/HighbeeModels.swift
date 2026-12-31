import Foundation

enum AssistantPhase: String {
    case sleeping
    case standby
    case awake
    case thinking
    case executing
    case speaking
}

enum HighbeeVoice: String, CaseIterable, Identifiable, Codable {
    case kore = "Kore"
    case zephyr = "Zephyr"
    case puck = "Puck"
    case charon = "Charon"
    case fenrir = "Fenrir"

    var id: String { rawValue }
    var note: String {
        switch self {
        case .kore: return "Warm and composed"
        case .zephyr: return "Light and airy"
        case .puck: return "Bright and brisk"
        case .charon: return "Deep and calm"
        case .fenrir: return "Clear and grounded"
        }
    }
}

enum HighbeeThemeMode: String, CaseIterable, Identifiable, Codable {
    case light, dark, system
    var id: String { rawValue }
    var label: String { rawValue.capitalized }
}

struct HighbeePreferences: Codable {
    var ownerName: String = ""
    var wakePhrase: String = "Hey Highbee"
    var keepScreenAwake: Bool = false
    var autoSleepSeconds: Int = 30
    var requireMessageConfirmation: Bool = true
    var speakReplies: Bool = true
    var useStudioVoice: Bool = true
    var voice: HighbeeVoice = .kore
    var themeMode: HighbeeThemeMode = .light
    var serverURL: String = ""
}

struct DeviceContact: Identifiable, Codable {
    var id: String
    var name: String
    var phone: String
    var email: String
}

struct ActionPlan: Codable {
    var understood: Bool
    var intent: String
    var appId: String
    var appName: String
    var recipient: String = ""
    var subject: String = ""
    var message: String = ""
    var query: String = ""
    var settingKey: String = ""
    var settingValue: String = ""
    var spokenReply: String
    var steps: [String] = []
    var shouldAutoSend: Bool = false
}

struct CommandLogEntry: Identifiable, Codable {
    var id: String = UUID().uuidString
    var rawCommand: String
    var appName: String
    var spokenReply: String
    var status: String
    var route: String = "local"
    var timingMs: Double = 0
    var date: Date = Date()
}

struct PendingMessageDraft: Identifiable {
    var id: String = UUID().uuidString
    var rawCommand: String
    var plan: ActionPlan
    var resolvedName: String
    var resolvedPhone: String
}

struct SupportedIOSApp: Identifiable {
    var id: String
    var name: String
    var category: String
    var scheme: String
    var available: Bool
    var exampleCommand: String
}

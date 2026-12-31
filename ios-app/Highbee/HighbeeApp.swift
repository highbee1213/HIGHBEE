import SwiftUI

@main
struct HighbeeApp: App {
    @StateObject private var store = HighbeePreferencesStore()
    @StateObject private var contacts = ContactsService()
    @StateObject private var speech = SpeechAndAudioService()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .environmentObject(contacts)
                .environmentObject(speech)
                .preferredColorScheme(colorScheme)
        }
    }

    private var colorScheme: ColorScheme? {
        switch store.preferences.themeMode {
        case .light: return .light
        case .dark: return .dark
        case .system: return nil
        }
    }
}

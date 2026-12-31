import UIKit

/// Legitimate iOS app discovery and handoff using declared URL schemes and Universal Links.
/// Respects Apple platform restrictions (does not claim Android AccessibilityService).
enum AppDiscoveryAndHandoff {
    static func supportedApps() -> [SupportedIOSApp] {
        let catalog: [(String, String, String, String, String)] = [
            ("whatsapp", "WhatsApp", "Messaging", "whatsapp://", "Open WhatsApp"),
            ("messages", "Messages", "Messaging", "sms:", "Text Hosea hi"),
            ("telegram", "Telegram", "Messaging", "tg://", "Open Telegram"),
            ("slack", "Slack", "Messaging", "slack://", "Open Slack"),
            ("gmail", "Gmail", "Email", "googlegmail://", "Open Gmail"),
            ("mail", "Apple Mail", "Email", "mailto:", "Open Mail"),
            ("maps", "Apple Maps", "Navigation", "maps://", "Navigate to airport"),
            ("google_maps", "Google Maps", "Navigation", "comgooglemaps://", "Navigate to coffee shop"),
            ("spotify", "Spotify", "Media", "spotify://", "Play calm focus music"),
            ("youtube", "YouTube", "Media", "youtube://", "Open YouTube"),
            ("chrome", "Chrome", "Browser", "googlechrome://", "Search for weather"),
            ("instagram", "Instagram", "Social", "instagram://", "Open Instagram"),
            ("facebook", "Facebook", "Social", "fb://", "Open Facebook"),
            ("shortcuts", "Shortcuts", "Automation", "shortcuts://", "Open Shortcuts")
        ]
        return catalog.map { id, name, category, scheme, example in
            let canOpen = URL(string: scheme).map { UIApplication.shared.canOpenURL($0) } ?? false
            return SupportedIOSApp(
                id: id,
                name: name,
                category: category,
                scheme: scheme,
                available: canOpen,
                exampleCommand: example
            )
        }
    }

    static func openWhatsApp(phone: String, message: String) -> Bool {
        let digits = phone.filter { $0.isNumber }
        let encoded = message.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let urlStr = digits.isEmpty
            ? "whatsapp://send?text=\(encoded)"
            : "https://wa.me/\(digits)?text=\(encoded)"
        return openURLString(urlStr)
    }

    static func openSMS(phone: String, message: String) -> Bool {
        let sanitized = phone.filter { $0.isNumber || $0 == "+" }
        let encoded = message.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        if sanitized.isEmpty {
            return openURLString("sms:?body=\(encoded)")
        }
        return openURLString("sms:\(sanitized)&body=\(encoded)")
    }

    static func openDialer(phone: String) -> Bool {
        let cleaned = phone.filter { $0.isNumber || $0 == "+" }
        guard !cleaned.isEmpty else { return false }
        return openURLString("tel:\(cleaned)")
    }

    static func openEmail(to: String, subject: String, body: String) -> Bool {
        let s = subject.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let b = body.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        return openURLString("mailto:\(to)?subject=\(s)&body=\(b)")
    }

    static func openMaps(destination: String) -> Bool {
        let q = destination.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        return openURLString("https://maps.apple.com/?daddr=\(q)")
    }

    static func openSpotify(query: String) -> Bool {
        let q = query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        if openURLString("spotify:search:\(q)") { return true }
        return openURLString("https://open.spotify.com/search/\(q)")
    }

    static func openWebSearch(query: String) -> Bool {
        let q = query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        return openURLString("https://www.google.com/search?q=\(q)")
    }

    static func openByAppQuery(_ query: String) -> Bool {
        let q = query.lowercased()
        switch q {
        case "whatsapp": return openURLString("whatsapp://")
        case "messages", "sms": return openURLString("sms:")
        case "telegram": return openURLString("tg://")
        case "slack": return openURLString("slack://")
        case "gmail": return openURLString("googlegmail://")
        case "mail": return openURLString("mailto:")
        case "maps", "apple maps": return openURLString("maps://")
        case "google maps": return openURLString("comgooglemaps://")
        case "spotify", "music": return openURLString("spotify://")
        case "youtube": return openURLString("youtube://")
        case "chrome": return openURLString("googlechrome://")
        case "instagram": return openURLString("instagram://")
        case "shortcuts": return openURLString("shortcuts://")
        case "settings": return openURLString(UIApplication.openSettingsURLString)
        default:
            return openWebSearch(query: query)
        }
    }

    private static func openURLString(_ string: String) -> Bool {
        guard let url = URL(string: string), UIApplication.shared.canOpenURL(url) || string.hasPrefix("https://") else {
            return false
        }
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
        return true
    }
}

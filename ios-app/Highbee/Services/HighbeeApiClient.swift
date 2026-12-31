import Foundation

/// HTTPS-only API client for HIGHBEE iOS.
/// Zero API keys are embedded inside the iOS app bundle.
final class HighbeeApiClient {
    struct CommandResponse: Decodable {
        let rawCommand: String
        let route: String?
        let timingMs: Double?
        let plan: ActionPlan
    }

    private struct TTSResponse: Decodable {
        let audioBase64: String
        let mimeType: String?
        let cached: Bool?
    }

    private let session: URLSession

    init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 15
        config.timeoutIntervalForResource = 30
        self.session = URLSession(configuration: config)
    }

    func defaultBaseURL() -> String {
        (Bundle.main.object(forInfoDictionaryKey: "HIGHBEE_SERVER_URL") as? String)?
            .trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
            ?? "https://ais-pre-fl5imscyxran2hz46kzehp-396244010505.europe-west1.run.app"
    }

    func effectiveURL(_ custom: String) -> String {
        let clean = custom.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        if clean.lowercased().hasPrefix("https://") { return clean }
        return defaultBaseURL()
    }

    func checkHealth(baseURL: String) async -> Bool {
        guard let url = URL(string: "\(effectiveURL(baseURL))/api/health") else { return false }
        do {
            let (_, resp) = try await session.data(from: url)
            return (resp as? HTTPURLResponse)?.statusCode == 200
        } catch {
            return false
        }
    }

    func sendCommand(
        baseURL: String,
        command: String,
        contacts: [DeviceContact],
        requireConfirmation: Bool
    ) async throws -> CommandResponse {
        guard let url = URL(string: "\(effectiveURL(baseURL))/api/assistant/command") else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        let payload: [String: Any] = [
            "command": command,
            "contacts": contacts.prefix(40).map { ["name": $0.name, "phone": $0.phone, "email": $0.email] },
            "currentTime": ISO8601DateFormatter().string(from: Date()),
            "autoSendAll": !requireConfirmation
        ]
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)

        let (data, resp) = try await session.data(for: request)
        guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return try JSONDecoder().decode(CommandResponse.self, from: data)
    }

    func synthesizeSpeech(baseURL: String, text: String, voice: HighbeeVoice) async -> Data? {
        guard let url = URL(string: "\(effectiveURL(baseURL))/api/assistant/tts") else { return nil }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let payload = ["text": String(text.prefix(400)), "voice": voice.rawValue]
        request.httpBody = try? JSONSerialization.data(withJSONObject: payload)

        do {
            let (data, resp) = try await session.data(for: request)
            guard (resp as? HTTPURLResponse)?.statusCode == 200 else { return nil }
            let decoded = try JSONDecoder().decode(TTSResponse.self, from: data)
            return Data(base64Encoded: decoded.audioBase64)
        } catch {
            return nil
        }
    }
}

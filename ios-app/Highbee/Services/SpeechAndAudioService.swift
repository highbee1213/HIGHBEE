import AVFoundation
import Foundation
import Speech

final class SpeechAndAudioService: NSObject, ObservableObject, AVAudioPlayerDelegate, AVSpeechSynthesizerDelegate {
    @Published var isListening: Bool = false
    @Published var transcript: String = ""
    @Published var micAuthorized: Bool = false
    @Published var speechAuthorized: Bool = false

    private let audioEngine = AVAudioEngine()
    private let speechRecognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var player: AVAudioPlayer?
    private let synthesizer = AVSpeechSynthesizer()
    private var onSpeakDone: (() -> Void)?

    override init() {
        super.init()
        synthesizer.delegate = self
        refreshPermissions()
    }

    func refreshPermissions() {
        if #available(iOS 17.0, *) {
            micAuthorized = (AVAudioApplication.shared.recordPermission == .granted)
        } else {
            micAuthorized = (AVAudioSession.sharedInstance().recordPermission == .granted)
        }
        speechAuthorized = (SFSpeechRecognizer.authorizationStatus() == .authorized)
    }

    func requestPermissions() {
        if #available(iOS 17.0, *) {
            AVAudioApplication.requestRecordPermission { [weak self] granted in
                DispatchQueue.main.async { self?.micAuthorized = granted }
            }
        } else {
            AVAudioSession.sharedInstance().requestRecordPermission { [weak self] granted in
                DispatchQueue.main.async { self?.micAuthorized = granted }
            }
        }
        SFSpeechRecognizer.requestAuthorization { [weak self] status in
            DispatchQueue.main.async { self?.speechAuthorized = (status == .authorized) }
        }
    }

    func startListening(onFinal: @escaping (String) -> Void) {
        stopSpeaking()
        stopListening()
        guard micAuthorized, speechAuthorized, let recognizer = speechRecognizer, recognizer.isAvailable else {
            return
        }

        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)
        } catch {
            return
        }

        let inputNode = audioEngine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            return
        }

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        self.request = req

        inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            req.append(buffer)
        }

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            self.request = nil
            return
        }
        isListening = true
        transcript = ""

        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            guard let self = self else { return }
            if let result = result {
                let text = result.bestTranscription.formattedString
                DispatchQueue.main.async { self.transcript = text }
                if result.isFinal {
                    DispatchQueue.main.async {
                        self.stopListening()
                        onFinal(text)
                    }
                }
            }
            if error != nil {
                DispatchQueue.main.async { self.stopListening() }
            }
        }
    }

    func stopListening() {
        if audioEngine.isRunning {
            audioEngine.stop()
            audioEngine.inputNode.removeTap(onBus: 0)
        }
        request?.endAudio()
        request = nil
        task?.cancel()
        task = nil
        isListening = false
    }

    func playWavData(_ data: Data, completion: @escaping () -> Void) {
        stopSpeaking()
        onSpeakDone = completion
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .spokenAudio, options: .duckOthers)
        try? session.setActive(true)
        do {
            player = try AVAudioPlayer(data: data)
            player?.delegate = self
            player?.play()
        } catch {
            notifyDone()
        }
    }

    func speakFallback(_ text: String, completion: @escaping () -> Void) {
        stopSpeaking()
        onSpeakDone = completion
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
        utterance.rate = 0.5
        synthesizer.speak(utterance)
    }

    func stopSpeaking() {
        player?.stop()
        player = nil
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
        onSpeakDone = nil
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        DispatchQueue.main.async { self.notifyDone() }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.notifyDone() }
    }

    private func notifyDone() {
        let cb = onSpeakDone
        onSpeakDone = nil
        cb?()
    }
}

import SwiftUI

struct HighbeeOrbView: View {
    let phase: AssistantPhase
    let onTap: () -> Void

    @State private var pulse = false

    private var statusTitle: String {
        switch phase {
        case .sleeping: return "Resting"
        case .standby: return "Ready on tap · Hey Siri supported"
        case .awake: return "I'm listening"
        case .thinking: return "Understanding"
        case .executing: return "Opening app"
        case .speaking: return "Speaking reply"
        }
    }

    var body: some View {
        VStack(spacing: 12) {
            Button(action: onTap) {
                ZStack {
                    Circle()
                        .fill(
                            RadialGradient(
                                colors: [
                                    phase == .sleeping ? Color.gray.opacity(0.2) : Color.blue.opacity(0.28),
                                    Color.clear
                                ],
                                center: .center,
                                startRadius: 20,
                                endRadius: pulse ? 108 : 92
                            )
                        )
                        .frame(width: 210, height: 210)

                    Circle()
                        .stroke(
                            AngularGradient(
                                colors: [
                                    Color(red: 0.145, green: 0.388, blue: 0.922).opacity(0.55),
                                    Color(red: 0.176, green: 0.831, blue: 0.749).opacity(0.55),
                                    Color(red: 0.145, green: 0.388, blue: 0.922).opacity(0.55)
                                ],
                                center: .center
                            ),
                            lineWidth: 2
                        )
                        .frame(width: 158, height: 158)

                    Circle()
                        .fill(
                            LinearGradient(
                                colors: [.white, Color(red: 0.925, green: 0.957, blue: 1.0)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: 122, height: 122)
                        .shadow(color: Color.blue.opacity(0.14), radius: 14, y: 6)

                    HStack(spacing: 6) {
                        ForEach(0..<5, id: \.self) { index in
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color(red: 0.145, green: 0.388, blue: 0.922))
                                .frame(
                                    width: 5,
                                    height: barHeight(for: index)
                                )
                        }
                    }
                }
            }
            .buttonStyle(.plain)

            Text("HIGHBEE")
                .font(.title3.weight(.semibold))
            Text(statusTitle)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(.blue)
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) {
                pulse = true
            }
        }
    }

    private func barHeight(for index: Int) -> CGFloat {
        let base: [CGFloat] = [14, 22, 30, 22, 14]
        if phase == .sleeping { return 10 }
        return pulse ? base[index] + (index == 2 ? 12 : 6) : base[index]
    }
}

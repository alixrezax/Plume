import SwiftUI

struct SetupGuide: View {
    @Environment(\.dismissWindow) private var dismissWindow

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(spacing: 22) {
                    GuideHeader()
                    SetupSteps()
                }
                .padding(.horizontal, 28)
                .padding(.bottom, 22)
            }
            .scrollBounceBehavior(.basedOnSize)

            Divider()

            HStack(spacing: 16) {
                Text("Close Settings and press **⌘R** in X to reload.\nKeep Plume in Applications. It can stay closed.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                Button("Done", action: finish)
                    .controlSize(.large)
                    .keyboardShortcut(.cancelAction)
            }
            .padding(.horizontal, 28)
            .padding(.vertical, 16)
        }
        .background {
            LinearGradient(
                colors: [.blue.opacity(0.11), .blue.opacity(0.035), .clear],
                startPoint: .top, endPoint: .center
            )
            .ignoresSafeArea()
        }
        .frame(minWidth: 392, idealWidth: 540, maxWidth: 660,
               minHeight: 450, idealHeight: 720, maxHeight: 760)
    }

    private func finish() {
        dismissWindow(id: "guide")
    }
}

#Preview {
    SetupGuide()
}

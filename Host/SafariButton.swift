import SwiftUI

struct SafariButton: View {
    @State private var failedToOpen = false

    var body: some View {
        Button("Open in Safari", systemImage: "safari", action: openSafari)
            .buttonStyle(.borderedProminent)
            .tint(.blue)
            .controlSize(.large)
            .keyboardShortcut(.defaultAction)
            .accessibilityHint("Opens x.com in Safari.")
            .alert("Open x.com manually", isPresented: $failedToOpen) {
                Button("OK", role: .cancel) {}
            } message: {
                Text("Open Safari, enter x.com in the address bar, and press Return.")
            }
    }

    private func openSafari() {
        let workspace = NSWorkspace.shared
        guard let safari = workspace.urlForApplication(withBundleIdentifier: "com.apple.Safari"),
              let website = URL(string: "https://x.com/") else {
            failedToOpen = true
            return
        }
        Task {
            do {
                _ = try await workspace.open([website], withApplicationAt: safari, configuration: .init())
            } catch {
                failedToOpen = true
            }
        }
    }
}

import SwiftUI

@main
struct PlumeApp: App {
    var body: some Scene {
        Window("Plume", id: "guide") {
            SetupGuide()
        }
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 540, height: 650)
        .windowResizability(.contentSize)
        .commands { CommandGroup(replacing: .newItem) {} }
    }
}

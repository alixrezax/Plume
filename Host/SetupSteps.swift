import SwiftUI

struct SetupSteps: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 15) {
            SetupStep(number: 1, title: "Open x.com in Safari") {
                SafariButton()
            }
            Divider()
            SetupStep(number: 2, title: "Add X to the Dock") {
                Text("In Safari, choose **File → Add to Dock**. Name the app **X**, then click **Add**.")
                    .foregroundStyle(.secondary)
            }
            Divider()
            SetupStep(number: 3, title: "Open X from the Dock") {
                Text("Click **X** in the Dock, then choose **X → Settings** in the menu bar.")
                    .foregroundStyle(.secondary)
            }
            Divider()
            SetupStep(number: 4, title: "Turn on Plume") {
                Text("In **Extensions**, check the box next to **Plume for X**. Allow access to **x.com** if asked.")
                    .foregroundStyle(.secondary)
            }
            Divider()
            SetupStep(number: 5, title: "Hide the toolbar (optional)") {
                Text("In **General**, uncheck **Show navigation controls** to hide the navigation buttons and extension icons.")
                    .foregroundStyle(.secondary)
            }
        }
        .padding(20)
        .background(.regularMaterial, in: .rect(cornerRadius: 20))
        .overlay {
            RoundedRectangle(cornerRadius: 20)
                .strokeBorder(.primary.opacity(0.08))
                .allowsHitTesting(false)
        }
    }
}

import SwiftUI

struct GuideHeader: View {
    var body: some View {
        VStack(spacing: 6) {
            Image(nsImage: NSApplication.shared.applicationIconImage)
                .resizable()
                .scaledToFit()
                .frame(width: 86, height: 86)
                .shadow(color: .blue.opacity(0.16), radius: 12, y: 5)
                .background {
                    ForEach([126, 190, 254], id: \.self) { diameter in
                        Circle()
                            .stroke(.blue.opacity(0.12), lineWidth: 1)
                            .frame(width: CGFloat(diameter), height: CGFloat(diameter))
                    }
                    .mask {
                        LinearGradient(colors: [.white, .clear], startPoint: .center, endPoint: .bottom)
                    }
                }
                .accessibilityHidden(true)
            Text("Set up Plume for X")
                .font(.largeTitle.bold())
                .accessibilityAddTraits(.isHeader)
            Text("Already have X in your Dock? Start at step 3.")
                .foregroundStyle(.secondary)
        }
        .multilineTextAlignment(.center)
    }
}

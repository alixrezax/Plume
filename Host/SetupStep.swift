import SwiftUI

struct SetupStep<Detail: View>: View {
    let number: Int
    let title: LocalizedStringResource
    @ContentBuilder let detail: Detail

    var body: some View {
        HStack(alignment: .top, spacing: 13) {
            Text(number, format: .number)
                .font(.headline.monospacedDigit())
                .foregroundStyle(.blue)
                .frame(minWidth: 26, minHeight: 26)
                .background(.blue.opacity(0.11), in: .circle)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 5) {
                Text(title)
                    .font(.title3.bold())
                    .accessibilityLabel("Step \(number). \(Text(title))")
                    .accessibilityAddTraits(.isHeader)
                detail.lineSpacing(2)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .contain)
    }
}

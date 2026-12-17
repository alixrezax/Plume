<p align="center">
  <img src="Extension/icon128.png" width="96" height="96" alt="">
</p>
<h1 align="center">Plume</h1>
<p align="center">
  A compact, single-column view of X for Safari on Mac.<br>
  Inspired by the classic Tweetbot for Mac.
</p>
<p align="center">
  <strong><a href="https://github.com/alixrezax/Plume/releases/latest">Download Plume for Mac</a></strong>
  · <a href="#installation">Installation</a>
  · <a href="#keyboard-shortcuts">Shortcuts</a>
  · <a href="#development">Development</a>
</p>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/timeline-dark.png">
    <img src="docs/timeline-light.png" width="666" alt="Plume’s Following timeline with a compact sidebar, a new-posts bubble and three sample posts.">
  </picture>
  <br><sub>Preview with sample posts. Plume follows the light or dark appearance you choose in X.</sub>
</p>

Plume is a Safari Web Extension that gives [x.com](https://x.com) a Mac-style sidebar, a fixed toolbar and a timeline that fits in a narrow window. Add X to your Dock to use it in its own window. The included SwiftUI app walks you through setup.

## Installation

Requires **macOS 15 or later** on Apple silicon or Intel. Both methods install the same signed, Apple-notarized app.

### Homebrew

Install from the [Plume Homebrew tap](https://github.com/alixrezax/homebrew-tap).

```sh
brew install --cask alixrezax/tap/plume
```

To update later, run `brew upgrade --cask alixrezax/tap/plume`.

### Download the DMG

Download the **.dmg** from the [latest release](https://github.com/alixrezax/Plume/releases/latest). Open it and drag **Plume** into **Applications**.

## Set up Plume

Open **Plume** from Applications for the setup guide. If X is already in your Dock, skip to step 3.

1. Open [x.com](https://x.com) in Safari.
2. Choose **File → Add to Dock**. Name the app **X** and click **Add**.
3. Open **X** from the Dock and choose **X → Settings** in the menu bar.
4. In **Extensions**, enable **Plume for X** and allow access to **x.com** if prompted.
5. **Hide the toolbar (optional).** In **General**, uncheck **Show navigation controls**. This hides the navigation buttons and extension icons above the timeline. Plume stays enabled.

Close Settings and press **⌘R** in X to reload. Keep Plume in Applications. You can close the setup window once the extension is enabled.

> **Using a Safari tab?** Enable **Plume for X** in **Safari → Settings → Extensions** instead. Safari and the Dock app have separate extension settings.

## Using Plume

- **Catch up at your own pace.** Click **Timeline** to choose a feed. When X announces new posts, a blue bubble stays within reach as you scroll.
- **Pull to refresh.** At the top of your Home timeline, start a new two-finger pull down on the trackpad. Lift your fingers when the toolbar says **Release to refresh**. Turn the gesture off in the sliders menu.
- **Customize your sidebar.** Open the sliders menu or **More (…)** and choose **Customize sidebar**. Check the shortcuts you want, including Likes, Communities, Grok and X settings. Unchecked shortcuts stay in **More** and keep their keyboard shortcuts. Choose **Reset sidebar** to restore the original seven.
- **Keep your place in a thread.** The Post toolbar keeps the Back button visible while you read replies.
- **Switch accounts.** Click the two arrows under your avatar to open X’s account menu. Click the avatar itself to visit your profile.
- **Adjust the layout.** Use the sliders at the bottom of the sidebar to change text size, spacing, image previews, avatar shape and interaction counts.
- **Hide ads (optional).** Open the sliders at the bottom of the sidebar and check **Hide ads** to collapse promoted posts in your feeds. Turn it off to show them again. Plume filters the page locally. It cannot prevent X from downloading ads.
- **Reduce distractions.** Plume hides “Who to follow” and the Grok Bot promotion on Home. Regular posts that mention Grok stay visible.

Activity, Messages, Bookmarks and Lists share the compact layout. X still handles posting, messaging, account sign-in and feed order.

### Keyboard shortcuts

| Shortcut | Opens |
| --- | --- |
| ⌥1 | Timeline |
| ⌥2 | Mentions |
| ⌥3 | Activity |
| ⌥4 | Messages |
| ⌥5 | Bookmarks |
| ⌥6 | Explore |
| ⌥7 | Lists |

Shortcuts pause while you’re typing or using a dialog.

## Privacy and permissions

Plume requests access only to `https://x.com/*`. Its content script can read and change the page to lay out posts, controls and conversations. It saves reading, gesture and sidebar preferences in local extension storage. Plume has no analytics, backend, separate login or API key.

See the [extension manifest](Extension/manifest.json) and [content script](Extension/plume.js) for details.

## Troubleshooting

**Plume isn’t showing up.** Check that you enabled it in the window where you use X and granted access to x.com. Reload the page. Plume keeps the original layout on pages where it cannot find the desktop navigation it needs.

**Something looks wrong.** Open the sliders menu and choose **Show original X layout**. Click **Restore Plume** or reload to switch back. To disable Plume entirely, uncheck it in Extensions and reload.

X changes its page structure regularly. If something breaks, [open an issue](https://github.com/alixrezax/Plume/issues/new) with your macOS, Safari and Plume versions, the affected view, and steps to reproduce it. Please redact names, handles and private messages from screenshots.

## Development

Clone the project and open the included Xcode project on a Mac.

```sh
git clone https://github.com/alixrezax/Plume.git
cd Plume
open Plume.xcodeproj
```

Choose your Apple development team for both **Plume** and **Plume for X** under **Signing & Capabilities**. Select the **Plume** scheme and run it on **My Mac**. If you change the bundle identifiers, keep the extension identifier prefixed with the app identifier.

- [Host](Host/) contains the SwiftUI setup guide.
- [Extension](Extension/) contains the Safari manifest, JavaScript and CSS.
- [Tests](Tests/) contains WebKit tests with local fixtures.
- [project.yml](project.yml) is the XcodeGen specification. Regenerate the project with `xcodegen generate` if you change its structure.

### Run the tests

Use Node.js 20 or later and npm. The tests intercept page requests and run without an X account.

```sh
npm ci
npx playwright install webkit
npm test
```

Contributions are welcome. For layout fixes, please include a regression test using sample content and check both light and dark appearances.

## License

[MIT](LICENSE) © 2026 Alireza Khoddam.

Plume is an independent project. It is not affiliated with X Corp. or Tapbots.

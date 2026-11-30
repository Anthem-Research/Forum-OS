# PARC launcher

A native, ordinary Android home app. No root, device owner, accessibility permission, account, or network permission is needed for the launcher itself. This module is separate from the older Forum managed-device app.

Build: `bash gradlew :launcher:assembleDebug :launcher:testDebugUnitTest :launcher:lintDebug`.

Install the generated APK on Android 11 or later, open PARC, and choose the three-dot menu → Make PARC the home app. Android asks for confirmation. To reverse, choose Android home settings from the same menu.

The home display follows local time. Configure three daily periods, optional notes, automatic/light/dark theme, the 24-hour diagram, battery display, and suggestions. Suggestions are time-based, not monitored activity or live weather. The library has direct links to the PARC PWAs; installed Chrome WebAPKs with matching app names open directly. Other native apps can be chosen in settings. If no installed WebAPK is found, Android opens the web URL. Use One UI Home and force-stop Chrome before installing new PWAs if Android Chrome withholds installation.

This is not a kiosk or parental-control system. The debug artifact is suitable for evaluation; CI-generated debug signing keys may differ between builds, so in-place upgrades are not guaranteed until a stable signing setup exists. No existing applications or their data are removed by installing this launcher.

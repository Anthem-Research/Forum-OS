# PARC launcher

A native, ordinary Android home app. No root, device owner, accessibility permission, account, or network permission is needed for the launcher itself. This module is separate from the older Forum managed-device app.

Build: `bash gradlew :launcher:assembleDebug :launcher:testDebugUnitTest :launcher:lintDebug`.

Install the generated APK on Android 11 or later, open PARC, and choose the three-dot menu → Make PARC the home app. Android asks for confirmation. To reverse, choose Android home settings from the same menu.

The home display follows local time. Configure three daily periods, optional notes, automatic/light/dark theme, the 24-hour diagram, battery display, and suggestions. Suggestions are time-based, not monitored activity or live weather. The library has direct links to the PARC PWAs; installed Chrome WebAPKs with matching app names open directly. Other native apps can be chosen in settings. If no installed WebAPK is found, Android opens the web URL. Use One UI Home and force-stop Chrome before installing new PWAs if Android Chrome withholds installation.

This is not a kiosk or parental-control system. The debug artifact is suitable for evaluation; CI-generated debug signing keys may differ between builds, so in-place upgrades are not guaranteed until a stable signing setup exists. No existing applications or their data are removed by installing this launcher.


## Atlas Coin (0.2)

The Economy entry on Home opens a local household economy. Before handing the device to a child, open Parent and set a PIN. The child can submit work, see the current price and tax rules, order supplies or privileges, and audit accounts. Parents can approve/return work, set wages and prices, record income from sales, change the exchange-rate reference (rand cents per ATC), change prospective tax rates, review purchases and record public treasury expenditure.

ATC is an internal whole-unit accounting currency, not cryptocurrency or cash. The wallet, supplier reserve, public tax treasury and order escrow always sum to the issued supply. Wages recycle supplier reserve before issuing new coins; the tax rate and gross wage are fixed when work is submitted. Market purchases move coins into escrow until fulfilled or refunded. Resources, infrastructure and privileges have independent quantity accounts. Physical fulfilment, usage, generation and privilege redemption are recorded manually. The default market prices are examples, not live rand quotations; parent-set ATC prices do not automatically change when the exchange-rate reference changes.

Transactions are replayed and checked against a local SHA-256 hash chain on each write. This is a single-device audit trail, not decentralized consensus or independently secured against a device owner. No network, account or real money is involved. Parent PIN is salted and hashed, with a short lockout after repeated failed attempts. It protects this module only; ordinary Android settings and other launcher apps remain outside its authority. Game and TV credits are manual, not enforced by Android.

Parent > Administration > Backup exports the ledger as a text file using Android's file picker. On a fresh install, set the PIN and use Restore ledger backup before adding transactions. Do not overwrite or uninstall an existing installation before backing up the economy. The original Launcher debug APK may use a different debug signing key; Android may require uninstalling before installing this build. Use Android's own screen-time controls for actual app limits.

Tests: `bash gradlew :launcher:testDebugUnitTest :launcher:lintDebug :launcher:assembleDebug`. EconomyLedgerTest covers tax snapshots, deduplication, funds, escrow, refunds, stock, treasury and hash replay. For an actual deployment, verify the flows on the tablet.

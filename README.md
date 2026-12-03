# Buon

Buon is a private wardrobe and wear tracker. Milestone 1 stores photos and wear history in the browser's IndexedDB and works offline after the first successful load of the production build.

## Hosted version

Every push to `main` runs the tests, builds Buon, and publishes it to [Buon on GitHub Pages](https://minty-rust.github.io/buon/). On the iPhone, open that address in Safari and choose **Share → Add to Home Screen**. Buon checks for a new version each time it opens and reloads itself. Closet data stays on the phone. Each address keeps its own closet, so use a backup to move data from the local Wi-Fi preview.

## Desktop

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1
```

Open [Buon on your desktop](http://127.0.0.1:4173/). Use `npm.cmd run dev` for hot reload during development. Use the production preview above to test the service worker.

## iPhone over local HTTPS

1. Connect the iPhone and Windows PC to the same Wi-Fi. Run `ipconfig` and use the Wi-Fi adapter's IPv4 address in the commands below.
2. In PowerShell 7, prepare the local certificate and start the production preview.

   ```powershell
   $buonWifiIp = '192.168.68.55'
   ./scripts/local-https.ps1 -LanAddress $buonWifiIp
   npm.cmd run build
   $env:BUON_HTTPS = '1'
   npm.cmd run preview -- --host $buonWifiIp --port 4174
   ```

3. Transfer `.local-https/buon-ca.cer` to the iPhone and open it. In Settings, install the downloaded profile, then enable full trust for **Buon Local Development CA** under **General → About → Certificate Trust Settings**. [Apple certificate trust instructions](https://support.apple.com/en-us/102390)

   The CA is valid for one year and carries a critical Name Constraints extension, so it can only vouch for `localhost` and private IPv4 addresses (10.x, 172.16–31.x, 192.168.x), never for public websites. Even so, keep `.local-https` private, and remove the profile from the iPhone (**General → VPN & Device Management**) when you stop testing. If the profile was installed from an older run of the script, remove it and install the new one. The script replaces a CA without constraints automatically.
4. Browse to [the Wi-Fi preview](https://192.168.68.55:4174/) in Safari, adjusting the address if needed. Choose **Share → Add to Home Screen** and open Buon from its icon. [WebKit Home Screen app support](https://webkit.org/blog/14445/)
5. Add an item with **Take photo**, log two pieces with **Log today**, and export a backup from **Settings**. In the Home Screen app, export opens the share sheet; choose **Save to Files**. If a **Save backup file** button appears instead, tap it. Switch to Airplane Mode and reopen Buon to check that the closet still opens and accepts a wear. Accessing Buon at a different address opens a separate closet. Use a backup to move between addresses.

If the Wi-Fi address changes, rerun the certificate script with the new address. It reuses the same local certificate authority. After stopping the preview, clear the PowerShell setting with `Remove-Item Env:BUON_HTTPS`.

# Send It to My Laptop

Send a single file from a browser to another browser. The laptop starts a transfer and the phone scans a QR code. No phone app or account is required.

## Run on Windows

1. Install the LTS version of [Node.js](https://nodejs.org/) with npm. Node 24 works. Reopen your terminal after installation.
2. Extract the ZIP. Open the folder containing server.js in File Explorer, type `cmd` in the address bar and press Enter.
3. Run these commands in order.

```bat
npm install
npm start
```

Installation needs internet access. For later runs just use `npm start`. Keep that window open. Ctrl+C stops the relay and removes all transfers.

## Test on your Wi-Fi

1. Connect the laptop and phone to the same trusted home Wi-Fi. If Windows prompts about Node.js, allow access on private networks only.
2. Open the printed network URL in Edge on the laptop, for example `http://192.168.68.60:3000`. If several addresses appear, run `ipconfig` and use the IPv4 address under the active Wi-Fi adapter. Use the current address, which can change.
3. Click **Receive a file**. Scan the QR with the phone camera and tap the link. On iPhone tap **Choose a file**, then **Photo Library** for a photo or **Choose Files** for a PDF. Select one item, then tap **Send to laptop**.
4. Wait for **Ready to download on your laptop.** Check the name and size on the computer, click **Download**, then open the file from the browser's downloads list (Ctrl+J in Edge). Click **Clear transfer** when done. This leaves the saved copy alone.
5. To rehearse without a phone, click **Open upload page** under the QR to use a second tab.

If the scan fails, enter the laptop's network URL directly on the phone to check connectivity. Localhost on the phone means the phone itself. When the laptop uses localhost the server tries the first external IPv4 address, which could be a VPN or virtual adapter. Start a fresh session from the correct network URL instead. Guest networks can block communication between devices. Check private network firewall access and port 3000. Keep both pages open and the phone awake. If interrupted, retry within the same ten minutes. After expiry, start over with a new QR.

## One-take demo

Before recording, run the server and check Wi-Fi with a practice transfer. Open a sample photo on Windows to confirm the format works. If HEIC won't open, set iPhone Settings → Camera → Formats → Most Compatible before taking the demo shot. Start with the laptop home page visible.

1. Photograph something distinctive, like a handwritten note. Leave Camera open.
2. Click **Receive a file** and point the phone at the QR.
3. Tap the link, pick your newest photo from Photo Library and tap **Send to laptop**.
4. Show the confirmation and the laptop updating by itself. Click **Download** and open the photo from Edge's downloads menu.

The server preserves the exact bytes selected by the browser. A phone's photo picker may convert a photo before upload.

## How it works and hosting

- server.js runs Express and creates QR images locally. public/ contains plain HTML, CSS and JavaScript. The laptop polls for status. The phone sends the file as raw bytes with upload progress.
- Each session has separate random sender and receiver links. Anyone with the QR can submit one file. Keep the receiver URL private because it allows download and deletion. Only open files from people you trust.
- One nonempty file up to 25 MB (26,214,400 bytes). The relay keeps files in RAM only. Clear, expiry ten minutes after creation, or a restart releases the session and its file. There is no history or disk storage. This small server allows 200 sessions and eight simultaneous stored or pending files.
- For separate networks, run one persistent Node process on a reachable HTTPS host at the site root. Set the environment variable PUBLIC_URL to the actual public origin, for example `https://transfer.example.org`, before starting. PORT defaults to 3000. Forward requests to that port and allow bodies of at least 25 MB and sufficient upload time. Open the public URL on the laptop. Multiple independent workers would lose track of sessions.
- Local HTTP is unencrypted. Use only a trusted network for testing. HTTPS protects transit, but the relay can read files. Use a trusted host and add request rate limits at the proxy before exposing this demo publicly.

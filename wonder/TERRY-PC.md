# Run Wonder God's Eye View on Terry PC (Windows)

Keyless. No accounts, no sign-ups, nothing to accept.

## Option A: Node (recommended)

1. Install Git for Windows (https://git-scm.com/download/win) and Node.js 24 LTS
   (https://nodejs.org, 24.14 or newer) with the default options.
2. Open **PowerShell** (not as administrator) and run:

   ```powershell
   cd $HOME
   git clone -b wonder-layers https://github.com/devincarr1987-prog/gods-eye-view.git
   cd gods-eye-view
   npm ci
   npm run doctor
   npm run dev
   ```

3. Open http://localhost:4173 in Chrome. The Wonder layers are on the first
   time. Click **WONDER** (bottom left) ▸ **Lake Country** ▸ **Greers Ferry Lake**.
4. To stop: press Ctrl+C in PowerShell. To update later: `git pull`, `npm ci`,
   `npm run dev`.

## Option B: Docker Desktop

With Docker Desktop installed and running, in the cloned folder:

```powershell
docker compose up --build
```

then open http://localhost:4173. It listens on this PC only.

## Pinokio

Pinokio's one-click listing installs Bilawal's upstream repo, not this fork.
The fork carries the same Pinokio launcher (`pinokio/`), so Pinokio's
"Download from URL" with `https://github.com/devincarr1987-prog/gods-eye-view`
should install it once `wonder-layers` is the fork's default branch (Pinokio
clones the default branch). Not tested on Terry PC; Option A is the supported path.

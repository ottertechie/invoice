# North Parade Invoice Manager

North Parade Invoice Manager is a local-first desktop invoice application for creating invoices, generating PDFs, preparing email drafts, running backups, and viewing operational reports.

## Requirements

- Node.js + npm
- Rust + Cargo
- Tauri v2 prerequisites for your OS (WebView/runtime + build toolchain)
- Tauri CLI available in your environment (`cargo tauri ...`)

## Development / Test Mode (terminal-run)

This mode is for development/testing and is started from a terminal.

1) Install JavaScript dependencies:

```bash
npm install
```

2) Start the desktop app in dev mode:

```bash
cargo tauri dev
```

Notes:
- `cargo tauri dev` starts both the frontend dev server and the Tauri desktop app for this repo.
- No separate `npm run dev` terminal is required when using `cargo tauri dev`.
- This mode depends on the terminal process staying open.
- **Do not use development mode for normal day-to-day use. It is intended for testing and development only.**

## Production Build

Build the production desktop package with:

```bash
cargo tauri build
```

This runs the configured frontend build (`npm run build`) and creates production artifacts.

- `src-tauri/target/release/` contains general release build artifacts.
- `src-tauri/target/release/bundle/` contains installers and packaged apps intended for normal use.

**Do not run the app directly from the release folder unless you know what you are doing.**

## Run Production Without Keeping a Terminal Open

After `cargo tauri build`:

1. Go to:
   - `src-tauri/target/release/bundle/`
2. Run the installer/package for your OS.

Typical installer/package types:
- Windows: `.msi` or `.exe`
- macOS: `.app` or `.dmg`
- Linux: `.AppImage` or `.deb`

For normal daily use, launch the installed app from your OS (Start Menu / Applications / desktop shortcut), not from `cargo tauri dev`.

## First-Run Setup Notes

After first launch, review and set:
- business/document settings (name, address, logo)
- email templates
- backup settings (destination path, schedule, retention)

## Important Local-Data Note

- Keep the live SQLite database local to the machine.
- Do **not** run the live DB from a network share.
- Use the built-in backup workflow to copy recovery archives to your network destination.

## Troubleshooting

- **`npm install` fails**
  - Check internet/proxy access and npm registry policy in your environment.
  - Retry after confirming Node/npm versions are installed correctly.

- **Dev start fails (`cargo tauri dev`)**
  - Verify Rust/Cargo and Tauri prerequisites are installed.
  - Confirm Tauri CLI is available in your shell.

- **Production build fails (`cargo tauri build`)**
  - Confirm Rust toolchain and OS build dependencies are installed.
  - Check any missing Tauri/WebView prerequisites for your platform.

- **Packaged app does not open**
  - Reinstall from a fresh artifact in `src-tauri/target/release/bundle/`.
  - Confirm OS security prompts/quarantine settings are handled for the installed binary.

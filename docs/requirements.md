# Requirements Specification

This document is the source of truth for what vscode-discord-presence does and why. How the extension talks to Discord (pipe path, frames, handshake, activity payload, rate limiting, reconnect) is in `docs/discord-ipc.md`. How to work in this repository (commands, coding rules, commits) is in `CLAUDE.md`.

Behavior marked **[live test]** depends on the Discord client and has not been confirmed. Confirm it on a real Discord client before relying on it, then replace the marker with the result.

## Glossary

| Term | Code | Meaning |
|---|---|---|
| Activity | `activity` in `SET_ACTIVITY` | What Discord shows on the user's profile and in the member list. Also called Rich Presence. |
| Normal display | `activityBuilder` input with an editor | The activity while a file is open (see 5.1). |
| Idle display | `activityBuilder` input with `idle: true` | The activity while not working (see 5.2). |
| Window | one extension host process | Each VS Code window runs its own copy of the extension, with its own IPC connection. |
| Client ID | `discordPresence.clientId`, `DEFAULT_CLIENT_ID` | The ID of a Discord application registered in the Discord Developer Portal. Its name appears as the activity title. |
| Start time | `timestamps.start` | The origin of the elapsed time shown by Discord (see 5.4). |

## 1. Overview

A VS Code extension that shows what the user is working on as a Discord activity: the file name, the language with a file icon, the workspace name, and the elapsed time.

- **Name (repository and package)**: `vscode-discord-presence`
- **Discord application name**: `Visual Studio Code`, shown as the activity title (e.g. "Playing Visual Studio Code"). Registered in the Discord Developer Portal; its Application ID is `DEFAULT_CLIENT_ID`.
- **Users**: the author and friends.
- **Distribution**: a `.vsix` file installed manually. The extension is not published to the Marketplace (see 12).

## 2. Supported Environments

| Environment | Support |
|---|---|
| Windows | Supported |
| Linux | Planned. Only the pipe path differs (`discord-ipc.md` §1). |
| macOS | Undecided |
| Remote-SSH, WSL, Dev Containers | Supported through `"extensionKind": ["ui"]`: the extension runs on the local machine, where Discord runs, while the workspace is remote. |
| Discord desktop app | Required. Discord in a browser has no IPC and is not supported. |

- VS Code: the version in `engines.vscode` of `package.json` (currently `^1.144.0`).

## 3. Technology Stack

- **Language**: TypeScript (strict)
- **Build**: `tsc` into `out/`, no bundler
- **Package manager**: npm
- **Runtime dependencies**: none. The Discord IPC client is written with Node.js built-ins (`net`).
  - Reason: no supply-chain risk in what friends install, a small `.vsix`, and no bundler needed for `node_modules`.
- **Tests**: Mocha in the extension host via `@vscode/test-cli` and `@vscode/test-electron`
- **Lint**: ESLint with typescript-eslint
- **Packaging**: `@vscode/vsce` 4.0.0, run as `npx @vscode/vsce@4.0.0` (not added to `devDependencies`). 4.1.0 was skipped because it was only 6 days old.
- **Icon generation**: `scripts/generateIcons.mjs` (`npm run generate:icons`) renders the Material Icon Theme SVGs and the devicon VS Code logo to PNG with the installed Chrome or Edge in headless mode, and writes the icon map (6.2, 6.3). No dependency is added.

## 4. Privacy and Data Sent

The extension sends data only to the Discord desktop app on the same machine, over its local named pipe. It makes no network requests itself.

| Data | Source | Setting that hides it |
|---|---|---|
| File base name (e.g. `extension.ts`) | active text editor | `showFileName` |
| Language display name | `document.languageId` via `src/languages.ts` | `showLanguage` |
| File icon (an image URL chosen from the file name or the language, 6.2) | file base name and `document.languageId` | `showLanguage`; the file name is not used for it when `showFileName` is false |
| Workspace name | the folder or `.code-workspace` file name, not `vscode.workspace.name` (5.1) | `showWorkspace` |
| Start time | time of `activate` | (always sent, see 5.4) |
| Process ID | `process.pid` | (required by `SET_ACTIVITY`, not shown) |

- NEVER sent: full paths, folder names other than the workspace name, file contents, Git branch or remote, user names, remote host names.
- Everything in the activity is visible to anyone who can see the user's Discord profile. The `show*` settings exist so the user can hide what should not be public. `hiddenWorkspaces` hides the activity in chosen workspaces (5.6).
- Icon images are fetched by Discord from GitHub raw URLs (see 6.2), not by the extension.
- The Client ID is public information and may be embedded. A Client Secret or bot token is not needed and must never be in the code.

## 5. Display Specification

### 5.1 Normal Display (a file is open)

| Discord field | Content | Example | Setting |
|---|---|---|---|
| `details` | `Editing <file name>` | `Editing extension.ts` | `showFileName` |
| `state` | `In <workspace name>` | `In vscode-discord-presence` | `showWorkspace` |
| `assets.large_image` | File icon URL (6.2) | `<ICON_BASE_URL>/material/typescript.png` | `showLanguage` |
| `assets.large_text` | Language display name | `TypeScript` | `showLanguage` |
| `assets.small_image` | VS Code logo URL | `<ICON_BASE_URL>/vscode.png` | `showVSCodeLogo` |
| `assets.small_text` | `Visual Studio Code` | | `showVSCodeLogo` |
| `timestamps.start` | Start time (epoch ms) | | always |

- `showFileName` is false: `details` is `Editing a file`.
- `showLanguage` is false: `large_image` is the VS Code logo, `large_text` is `Visual Studio Code`, and `small_image` / `small_text` are omitted.
- `showVSCodeLogo` is false: `small_image` / `small_text` are omitted, so only the file icon is shown. The large image stays the VS Code logo when there is no file icon (`showLanguage` false, or idle), because Discord shows a placeholder when `large_image` is missing.
- `showWorkspace` is false, or the workspace has no name: `state` is omitted.
- The workspace name comes from the location (`src/presence/workspaceName.ts`): the `.code-workspace` file name without its extension, or the folder name when a single folder is open. An unsaved multi-root workspace and a window without a folder have no name. A folder name is not used in place of the name of an unsaved workspace (4).
- `vscode.workspace.name` is not sent. It is a display label: VS Code adds `(Workspace)`, translated by language packs, and the suffix of a remote extension, which is the text in brackets in the title bar (read from the VS Code 1.145.0 source; not confirmed in a Remote window, #10).
- Confirmed in VS Code 1.145.0: `t1-sample.code-workspace` showed `In t1-sample` without `(Workspace)`, a single folder showed `In window-a`, and the item `t1-sample` in `hiddenWorkspaces` hid the saved workspace. An unsaved multi-root workspace and an item written as the label are covered by unit tests only.
- String fields are limited to 128 characters; longer text is cut and ends with `…` (`discord-ipc.md` §5). Text shorter than 2 characters (e.g. the language names `C` and `R`) is padded with a zero-width space, because Discord rejects it (`discord-ipc.md` §5).
- The file name of an untitled editor is its title (e.g. `Untitled-1`).

### 5.2 Idle Display

- `details`: `Idling`
- `large_image`: VS Code logo; `large_text`: `Visual Studio Code`
- `state`, the language icon, and `small_image` are omitted.
- `timestamps.start` keeps the same start time as the normal display (idle does not reset it).

### 5.3 Switching to Idle

| Situation | Behavior |
|---|---|
| The displayed file is no longer open in any tab, and no text editor is active | Idle display immediately |
| A non-text tab (Settings, image preview, extension page, etc.) or the output panel is active | The last file stays displayed while its tab is still open |
| The VS Code window loses focus | Idle display after `idleTimeoutMinutes` minutes; nothing changes when `idleEnabled` is false |
| The window regains focus, or a text editor becomes active | Normal display immediately; the idle timer is cancelled |

- Focus is read from `vscode.window.state.focused` and `vscode.window.onDidChangeWindowState`.
- `idleTimeoutMinutes` is 0: idle display as soon as focus is lost.
- `idleEnabled` is false: losing focus never switches to the idle display, and the last file stays displayed. The first row (no file open) still switches to it, because there is no file to show.
- The active editor is `vscode.window.activeTextEditor`, followed by `onDidChangeActiveTextEditor`.
- Output panel: focusing it makes `activeTextEditor` an `output:` URI (confirmed in VS Code 1.144), which would show an internal channel name. Editors with the `output` scheme are ignored and the last file stays displayed (`IGNORED_SCHEMES` in `presenceController.ts`).
- Non-text tabs: `activeTextEditor` becomes `undefined` while Settings or another non-text tab is active. Treating that as idle showed `Idling` whenever the user opened Settings, so the last file stays displayed instead. Whether its tab is still open is checked through `vscode.window.tabGroups` (`TabInputText`, and the modified side of `TabInputTextDiff`), also on `onDidChangeTabs`.

### 5.4 Elapsed Time

- The start time is when the extension activated in that window (`activate`). It is always sent; there is no setting to hide it.
  - Reason (confirmed): when `timestamps` is omitted, Discord shows its own elapsed time from 0 instead of hiding it, so a hide setting cannot work.
- Each window has its own start time, because each window runs its own extension host. This is accepted for now. Sharing it through `context.globalState` is a future candidate.
- Toggling `enabled` off and on keeps the start time.

### 5.5 Multiple Windows

- **The last focused window is shown, and only that window is connected to Discord** (`src/presence/windowLeader.ts`).
  - Reason (confirmed with two windows): when several connections use the same Client ID, Discord shows only the activity of the connection made first. Activities sent later by other connections are accepted without an error but not shown.
- When a window gains focus, it writes its window ID to `context.globalState` (key `leaderWindowId`). It waits 1.5 s, then connects if the ID is still its own, and sends its activity after `READY`.
- Every window checks `leaderWindowId` every 1 s. A connected window whose ID is no longer stored clears its activity and disconnects (`discord-ipc.md` §8).
  - `globalState` written by one window was visible to another within the 2 s polling interval of the test (confirmed in VS Code 1.144).
  - The 1.5 s wait lets the previous window disconnect first, so the new connection is the only one.
- The connected window keeps its connection after losing focus to another app, and switches to the idle display after `idleTimeoutMinutes` unless `idleEnabled` is false (5.3). Windows that are not connected send nothing, so they never overwrite the display.
- A window that has never been focused since it started does not connect.
- A window hidden by `hiddenWorkspaces` with `hiddenWorkspaceMode` `hide` still takes the leader role when focused, but does not connect, so Discord shows nothing (5.6).
- Switching windows reconnects each time (about 0.3 s for the handshake in testing).

### 5.6 Hidden Workspaces

- `discordPresence.hiddenWorkspaces` lists the workspaces where the activity is hidden. The matching is in `src/presence/hiddenWorkspaces.ts`.
  - An item containing `/` or `\` is a path; any other item is a name. Items are trimmed, and empty items are ignored.
  - Name: compared with the workspace name (5.1, the name in `In <workspace name>`) and with `vscode.workspace.name`, ignoring case. The label is compared too, so that an item written as `proj (Workspace)` keeps hiding the workspace.
  - Path: compared with the `fsPath` of each workspace folder and of the `.code-workspace` file (except an `untitled` one). Both sides use `/` as the separator, drop trailing separators, and ignore case, so the comparison errs toward hiding. A folder inside a listed path also matches; `C:\work` does not match `C:\workshop`.
  - Remote folders match their remote path (e.g. `/home/me/app`). Their `fsPath` on Windows uses `\`, which the normalization handles.
  - A multi-root workspace is hidden when any of its folders matches. A window without a folder or workspace never matches.
  - Paths are compared locally only and never sent (4).
- `discordPresence.hiddenWorkspaceMode`:
  - `hide` (default): the window does not connect, the same as `enabled` false. It still takes the leader role when focused (5.5), so the other windows disconnect and Discord shows nothing.
  - `mask`: the window connects and sends the display for `showFileName`, `showLanguage`, and `showWorkspace` all false: `Editing a file`, the large VS Code logo, and no `state`. The idle display is unchanged. `getPresenceSettings` in `config.ts` applies it; `activityBuilder.ts` does not know about it.
  - Any other value is treated as `hide`, which sends nothing.
- Changes to either setting or to the workspace folders apply at once.
- Confirmed with two windows: with `hide`, focusing the hidden window cleared the display, and the other window showed its activity again when focused. With `mask`, only `Editing a file` and the VS Code logo were shown. A name, a folder path, and a parent folder path all matched, and an empty list restored the normal display at once.

## 6. Language Names and File Icons

### 6.1 Language Names

- The VS Code API gives only `document.languageId` (e.g. `typescriptreact`), so `src/languages.ts` maps it to a display name. It no longer holds icons (6.2).
- A `languageId` that is not in the map is shown as is. Lookup uses `Object.hasOwn`, so IDs such as `constructor` are not matched against `Object.prototype`.
- The map covers common built-in `languageId`s (about 37).
- `large_text` stays the language display name even when the icon comes from the file name (e.g. `package.json` shows the Node.js icon with `JSON`). Icon names such as `nodejs` or `react_ts` are internal names, not display text.

### 6.2 Choosing the File Icon

The icon follows the same rules as the Material Icon Theme file icons in the VS Code Explorer, so that the user sees the same icon on Discord as in the editor. `resolveFileIcon` in `src/presence/fileIcon.ts` (pure) picks the icon name from the map in `src/fileIconMap.ts`; the first match wins:

1. `fileNames`: the whole base name (e.g. `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `dockerfile`).
2. `fileExtensions`: the longest extension first (e.g. `a.test.ts` tries `test.ts`, then `ts`).
3. `languageIds`: `document.languageId` (e.g. `typescriptreact` -> `react_ts`, `plaintext` -> `document`). This also covers untitled editors, whose name is only a title.
4. The default file icon (`file`).

- Names and extensions are compared in lower case, as VS Code does.
- `showFileName` is false: steps 1 and 2 are skipped, so the icon does not reveal the hidden file name (e.g. the Node.js icon would point to `package.json`). The icon then shows only the language, which `showLanguage` already allows.
- Lookup uses `Object.hasOwn`, like 6.1.
- Folder icons, the `light` variants, and the theme's settings (icon packs, colors, custom associations) are not used. The map is the theme's default configuration, and the dark variants are used because their colors were made for dark backgrounds, like Discord's default theme.
- The theme's custom associations in the user's settings (`material-icon-theme.files.associations`) are not read, so the icon can differ from the editor for those files. Accepted.

### 6.3 Icons

- Stored in the repository and passed to Discord as GitHub raw URLs.
  - Base URL: `https://raw.githubusercontent.com/necotan/vscode-discord-presence/main/assets/icons`, defined once as `ICON_BASE_URL` in `src/presence/activityBuilder.ts` (not in `config.ts`, which imports `vscode`).
  - The repository must be public, or Discord cannot fetch the images.
- File icons: `assets/icons/material/<icon>.png`.
  - Source: Material Icon Theme `5.40.0` (MIT), from the npm package `material-icon-theme` on jsDelivr: `dist/material-icons.json` for the map, `icons/<icon>.svg` for the images, and `LICENSE`. 5.40.0 was released on 2026-10-26.
  - The npm package is used instead of the GitHub repository, because the repository has about 900 SVGs and the package has all 1256 (the color variants are generated at build time).
  - Only the icons used by `fileNames`, `fileExtensions`, `languageIds`, and `file` are generated (about 600 of 1256); folder icons are skipped.
  - The separate `material/` folder keeps the theme's icon names (`typescript`, `react`, `vscode`, etc.) apart from `vscode.png`, and gives every file icon a new URL, so Discord does not show an old devicon image cached at the same URL (14).
- VS Code logo: `assets/icons/vscode.png`, devicon `v2.17.0` (MIT), unchanged. Used for `small_image`, and for `large_image` when `showLanguage` is false or idle (5.1, 5.2).
- Format: PNG, 256x256, transparent background, the icon drawn at 224x224 in the center so that Discord's rounded corners do not cut it. The Material icons are simple vector shapes made for 16 px, so 256 px is enough for Discord's large image. `vscode.png` stays 512x512.
- The extension does not check whether a URL exists (that would need a network request).
- Generation: `npm run generate:icons`:
  1. Downloads the pinned `material-icons.json` and writes `src/fileIconMap.ts` (generated; do not edit by hand) with `fileNames`, `fileExtensions`, `languageIds`, and `file`.
  2. Renders each icon used in the map to `assets/icons/material/<icon>.png`, and `vscode` to `assets/icons/vscode.png`.
  3. Writes `assets/icons/material/LICENSE-material-icon-theme.txt` and `assets/icons/LICENSE-devicon.txt` (MIT requires the notice with copies).
  - All icons are rendered in one browser process through the Chrome DevTools Protocol (Node.js built-in `WebSocket`, Node 22 or later), because starting a browser for each of about 600 icons is too slow. The devicon script started one per icon.
  - Windows: a browser process started per icon returned before the PNG was written; with the DevTools Protocol the script receives the image data directly.
  - Updating is optional. A new Material Icon Theme release changes nothing here until the pinned version is changed, because the map ships in the `.vsix` and the PNGs are served from this repository. The only effect is that the Explorer and Discord can differ for files the new release covers.
- Updating Material Icon Theme:
  1. Choose a version released at least about 2 weeks before, and change `MATERIAL_VERSION` in `scripts/generateIcons.mjs`.
  2. Run `npm run generate:icons`.
  3. Check `git status` for deleted PNGs in `assets/icons/material/`. Released versions whose map still points to them show no icon on Discord once the change reaches `main` (the same happened to versions up to 0.3.1 when the devicon PNGs were removed in 0.4.0).
  4. Run `npm run lint` and `npm test`, then commit `src/fileIconMap.ts` and the PNGs together, and update the version and the README credits in this section and in both READMEs.
  5. Release a new `.vsix` if the map changed. Changed images under the same names reach every version once merged into `main`, but Discord may show the cached image for a while (14). If PNGs were deleted, ask users to update in the release notes.
- Discord cannot show SVG image URLs, so PNG is used.
- The icons are fetched from the `main` branch, so new icons display only after they are merged into `main`.
- List the sources and licenses in the README: Material Icon Theme (MIT) and the icon sources it credits (Material Design Icons by Pictogrammers and Material Symbols by Google, both Apache License 2.0 for the icons, checked when importing 5.40.0), and devicon (MIT). The logos are trademarks of their owners.
- Discord displays the GitHub raw URLs in `large_image` and `small_image` (confirmed with the devicon TypeScript, Rust, and Markdown icons).
- Confirmed with the Material icons (5.40.0, Discord dark theme): `package.json` showed `nodejs`, `tsconfig.json` showed `tsconfig` with the text `JSON with Comments`, `sample.test.ts` showed `test-ts`, and `sample.ts` showed `typescript`. `sample.ts` appeared a while after the others; a new URL can take time on its first fetch by Discord.
- **[live test]** An untitled editor, `showFileName` false, and the Discord light theme.

## 7. Settings (`contributes.configuration`)

| Key | Type | Default | Description |
|---|---|---|---|
| `discordPresence.enabled` | boolean | `true` | Turns the whole extension on or off |
| `discordPresence.clientId` | string | `""` | Application ID of the user's own Discord application, used to change the activity title (the application name); empty uses `DEFAULT_CLIENT_ID` ("Visual Studio Code") |
| `discordPresence.showFileName` | boolean | `true` | Show the file name |
| `discordPresence.showLanguage` | boolean | `true` | Show the language name and icon |
| `discordPresence.showVSCodeLogo` | boolean | `true` | Show the small VS Code logo in the corner of the language icon |
| `discordPresence.showWorkspace` | boolean | `true` | Show the workspace name |
| `discordPresence.hiddenWorkspaces` | string[] | `[]` | Workspace names or folder paths where the activity is hidden (5.6) |
| `discordPresence.hiddenWorkspaceMode` | `"hide"` \| `"mask"` | `"hide"` | `hide`: show nothing; `mask`: show only `Editing a file` and the VS Code logo (5.6) |
| `discordPresence.idleEnabled` | boolean | `true` | Switch to the idle display after losing focus (5.3); `false` keeps the last file. The idle display with no file open is unchanged |
| `discordPresence.idleTimeoutMinutes` | number | `5` | Minutes after losing focus before the idle display; `0` is immediate. Minimum `0`. Ignored when `idleEnabled` is false |

- `DEFAULT_CLIENT_ID` in `src/config.ts` is filled in by the author after registering the Discord application.
- Changes are applied at once through `onDidChangeConfiguration`:
  - `show*` and `idleTimeoutMinutes`: rebuild and resend the activity.
  - `idleEnabled` false: cancel the idle timer and return from the idle display to the last file. `idleEnabled` true while the window is not focused: start the idle timer.
  - `clientId`: disconnect and reconnect with the new ID.
  - `hiddenWorkspaces`, `hiddenWorkspaceMode`, and the workspace folders (`onDidChangeWorkspaceFolders`): connect or disconnect for `hide`, then rebuild and resend the activity.
  - `enabled` false: clear the activity and disconnect. `enabled` true: connect.

## 8. Commands

| Command ID | Title | Behavior |
|---|---|---|
| `discordPresence.reconnect` | Discord Presence: Reconnect | Disconnect, then connect at once (without waiting for the reconnect interval) |
| `discordPresence.toggle` | Discord Presence: Toggle | Invert `discordPresence.enabled`: in the workspace settings when they set it, otherwise in the user (global) settings |
| `discordPresence.showLog` | Discord Presence: Show Log | Open the `Discord Presence` output channel |
| `discordPresence.showMenu` | (not in the Command Palette) | Open the status bar menu (9.1) |

- `reconnect` only logs and does nothing when `enabled` is false, the workspace is hidden with `hide` (5.6), or another window is the connected one (5.5).
- `toggle` writes where the effective value comes from (`inspect`), so it always has a visible effect. Writing only the user setting did nothing when the workspace settings override it. After writing the workspace settings, it shows an information message, because `.vscode/settings.json` may be tracked by git.
- Titles are shown as `Discord Presence: <title>` through `"category": "Discord Presence"`.

## 9. Connection and Error Handling

| Situation | Behavior |
|---|---|
| Discord is not running | Normal state. Log only, no notification. Retry every 15 s. |
| Connection lost | Retry every 15 s. After reconnecting, send the current activity again. |
| Discord sends `CLOSE` (e.g. invalid Client ID) | Log its code and message, treat as disconnected, retry every 15 s. |
| `SET_ACTIVITY` returns `evt: "ERROR"` | Log it. Do not retry the same activity. |
| `enabled` is false | No connection and no retries. |
| Another VS Code window is focused | Clear the activity and close the pipe; no retries until this window is focused again (5.5). |
| `deactivate` | Clear the activity, then close the pipe (`discord-ipc.md` §8). |

- No error may escape from an event handler or a timer. Catch and log every connection and protocol error.
- Logs go to a `LogOutputChannel` named `Discord Presence` (`vscode.window.createOutputChannel(name, { log: true })`).
- The extension does not show notifications for connection state. The status bar shows it instead (9.1).

### 9.1 Status Bar

Each window shows one item on the right of the status bar (`src/statusBar.ts`): an icon for the state and the text `Discord`. The tooltip explains the state. The state is decided by `resolveStatus` in `src/presence/connectionStatus.ts`; a higher row wins.

| State | Condition | Icon | Tooltip |
|---|---|---|---|
| `disabled` | `enabled` is false | `circle-slash` | `Discord Presence is off.` |
| `hidden` | Hidden with `hiddenWorkspaceMode` `hide` (5.6) | `eye-closed` | `Hidden in this workspace (discordPresence.hiddenWorkspaces).` |
| `otherWindow` | Not the leader window (5.5) | `window` | `Another VS Code window is shown on Discord.` |
| `connecting` | Leader, waiting for `READY` | `sync~spin` | `Connecting to Discord...` |
| `waiting` | Leader, Discord not found, or disconnected (including `CLOSE`) | `debug-disconnect` | `Not connected to Discord. Retrying every 15 s.` |
| `connected` | Leader, `READY` received | `broadcast` | `Shown on Discord.`, or `Shown on Discord, masked in this workspace.` with `mask` (5.6) |

- The connection state comes from `onStateChange` of `DiscordIpcClient` (`discord-ipc.md` §7). The retries every 15 s stay `waiting`, so the icon does not spin each time Discord is not found.
- The color does not change: Discord not running is a normal state (9).
- The item has an ID and the name `Discord Presence`, so it can be hidden from the status bar context menu. There is no setting for it.
- Clicking it runs `discordPresence.showMenu`, a QuickPick with:
  1. `Turn Off` or `Turn On`: runs `discordPresence.toggle`.
  2. `Reconnect`: runs `discordPresence.reconnect`.
  3. `Show Log`: runs `discordPresence.showLog`.
  4. `Open Settings`: opens the Settings editor filtered by `@ext:<extension ID>`.

## 10. Module Structure

```
vscode-discord-presence/
├── CLAUDE.md
├── docs/
│   ├── requirements.md
│   └── discord-ipc.md
├── assets/icons/                  # vscode.png; material/ holds the file icons
└── src/
    ├── extension.ts               # activate / deactivate, wiring only
    ├── config.ts                  # settings, DEFAULT_CLIENT_ID
    ├── statusBar.ts               # status bar item and its menu
    ├── languages.ts               # languageId -> display name
    ├── fileIconMap.ts             # generated from Material Icon Theme (6.3); do not edit
    ├── ipc/
    │   ├── getIpcPath.ts          # pipe path per OS (Windows only for now)
    │   ├── frame.ts               # frame encode/decode with buffering (pure)
    │   └── discordIpc.ts          # connect, handshake, send, reconnect
    ├── presence/
    │   ├── activityBuilder.ts     # state + settings -> activity (pure), ICON_BASE_URL
    │   ├── connectionStatus.ts    # status bar state and text (pure)
    │   ├── fileIcon.ts            # file name + languageId -> icon name (pure, 6.2)
    │   ├── hiddenWorkspaces.ts    # hiddenWorkspaces matching (pure)
    │   ├── presenceController.ts  # editor and focus events, idle, debounce, throttle
    │   ├── windowLeader.ts        # which window is connected (globalState)
    │   └── workspaceName.ts       # workspace name from its location (pure)
    └── test/                      # unit tests; fakeDiscord.ts is a fake IPC server
```

- `frame.ts`, `activityBuilder.ts`, `connectionStatus.ts`, `fileIcon.ts`, `fileIconMap.ts`, `hiddenWorkspaces.ts`, `workspaceName.ts`, and `languages.ts` do not import `vscode`, so they can be tested with plain values.
- `discordIpc.ts` knows nothing about editors; `presenceController.ts` knows nothing about frames.

`package.json`:

- `"activationEvents": ["onStartupFinished"]`
- `"extensionKind": ["ui"]`
- `"dependencies"`: none

## 11. Testing

- Unit tests (`npm test`):
  - `frame.ts`: encoding; decoding a frame split across chunks, several frames in one chunk, and multi-byte UTF-8 JSON.
  - `activityBuilder.ts`: every row and rule in 5.1 and 5.2, each `show*` setting, truncation at 128 characters.
  - `languages.ts`: lookup and fallback.
  - `fileIcon.ts`: the order in 6.2 (name, longest extension, `languageId`, default), case, names with several dots, `showFileName` false, and prototype keys; that every icon in `fileIconMap.ts` has a PNG in `assets/icons/material/`, and `vscode.png` exists.
  - `connectionStatus.ts`: the order of the states in 9.1, each IPC state, and the tooltip text.
  - `hiddenWorkspaces.ts`: name and path matching, separators and case, folders inside a path, remote paths, multi-root workspaces, and a window without a workspace.
  - `workspaceName.ts`: a folder, a saved and an unsaved workspace, remote locations, root folders, and a window without a workspace.
  - `discordIpc.ts`: against `src/test/fakeDiscord.ts`, a fake server on its own named pipe, never the real Discord: handshake, sending, retry, disconnect, CLOSE, PING, `stop`, `reconnect`, `setClientId`, and `start` and `stop` racing a connection.
  - `windowLeader.ts`: claiming, losing and regaining the role between two instances that share a fake `globalState`, in the order of 5.5.
  - `config.ts`: where `toggleEnabled` writes, with a fake configuration.
- Manual tests: F5 (Extension Development Host) with the Discord desktop app running. Each milestone in 13 lists what to check.
- There are no automated tests against a real Discord client.
- CI: `.github/workflows/ci.yml` runs `npm ci` and `npm test` on `windows-latest` for each pull request and each push to `main`. `npm test` includes `compile` and `lint`.

## 12. Distribution

- Build with `npx @vscode/vsce@4.0.0 package`; install with "Extensions: Install from VSIX...".
- `package.json`: `publisher` `necotan` (extension ID `necotan.vscode-discord-presence`), `license` `MIT`, `repository` on GitHub, `displayName` `Discord Presence`. The publisher is not registered on the Marketplace; no Marketplace extension or publisher used the name when it was chosen.
  - Do not change `publisher` or `name`: a different ID installs as a separate extension, and both copies would connect to Discord.
- Versioning: the first release is `0.1.0`. Record each release in `CHANGELOG.md`.
- `README.md` (English) and `README.ja.md` (Japanese) have the same sections: features, requirements, installation, settings, commands, what is sent to Discord (4), development, credits (devicon and trademarks), license. Update both together.
- `.vscodeignore` keeps `.github/`, `src/`, maps, `out/test/`, `assets/` (served from GitHub), `scripts/`, `docs/`, `CLAUDE.md`, and `README.ja.md` out of the `.vsix`. The `.vsix` holds `out/` (without tests), `package.json`, `README.md`, `CHANGELOG.md`, and `LICENSE` (about 48 KB; `out/fileIconMap.js` with about 3700 entries is about 120 KB before compression). Check with `npx @vscode/vsce@4.0.0 ls` after adding files.

## 13. Milestones

Each milestone ends with manual test steps for the user. The next one starts after the user confirms.

1. **IPC connection**: connect to the pipe, handshake, receive `READY`, show a fixed test activity. Remove the `helloWorld` template.
2. **Basic display**: show the active file name, `languageId`, workspace name, and elapsed time; switching tabs updates the activity through the debounce and throttle.
3. **Idle and multiple windows**: implement 5.2-5.5 and run the multi-window live test.
4. **Settings and commands**: implement 7 and 8; setting changes apply at once.
5. **Language names and icons**: add the map and icon images; confirm the raw URLs display in Discord.
6. **Distribution**: README, `package.json` fields, `.vscodeignore`, build the `.vsix`.
7. **Material Icon Theme file icons**: generate the map and the PNGs (6.3), implement 6.2; confirm on Discord that `package.json`, `tsconfig.json`, `a.test.ts`, an untitled editor, and a file with `showFileName` false show the expected icons.

## 14. Open Questions

- **[live test]** Discord's cache time after an image changes at the same URL (6.2).
- Notebooks: not tested. A notebook cell editor is a text editor, so the notebook file name is expected to be shown (5.3).
- Language of the Discord text and setting descriptions: English only for now. Whether to localize with `package.nls.*.json` and `vscode.l10n`.

### Future Candidates

- Linux support (`discord-ipc.md` §1)
- Share the start time across windows (`globalState`)
- A setting to choose the activity title (the text after "Playing"), like `vscord.app.name` in vscord. **Deferred** (#8, closed as not planned): a custom title already works through `discordPresence.clientId` (README, "Changing the Name After "Playing"").
  - The title is the Discord application name tied to the Client ID and cannot be set in `SET_ACTIVITY`, so each choice needs its own registered Discord application.
  - Plan if reopened: `discordPresence.appName` with fixed choices (e.g. `Visual Studio Code`, `VS Code`, `Code`) mapped to built-in Client IDs, plus `Custom`, which uses `discordPresence.clientId`. Register the applications in the Discord Developer Portal first.

# Changelog

## [0.4.0] - 2026-12-03

- Added `idleEnabled`. When it is off, the last file stays shown after VS Code loses focus, instead of switching to `Idling`. `Idling` is still shown when no file is open.
- The icon is now chosen from the file name, like the Material Icon Theme in the Explorer (e.g. `package.json` shows the Node.js icon, `*.test.ts` shows the test icon). Hover text is still the language name.
- The file icons are now from Material Icon Theme instead of devicon. Earlier versions no longer show language icons, because their images were removed; update to this version.
- With `showFileName` off, the icon is chosen from the language only, so it does not reveal the file name.

## [0.3.1] - 2026-11-05

- Fixed the workspace name including the remote connection (such as the SSH host) or `(Workspace)`. It is now the folder name or the name of the `.code-workspace` file.
- Fixed `hiddenWorkspaces` not matching that name in those windows.
- An unsaved multi-root workspace no longer shows a workspace name.

## [0.3.0] - 2026-11-04

- Added a status bar item that shows whether this window is shown on Discord, with a menu to turn it off or on, reconnect, show the log, or open the settings.
- Added the **Discord Presence: Show Log** command.
- Fixed **Discord Presence: Toggle** doing nothing when `discordPresence.enabled` is set in the workspace settings. It now switches the workspace setting.

## [0.2.0] - 2026-11-04

- Added `hiddenWorkspaces` and `hiddenWorkspaceMode` to hide the activity, or show only "Editing a file", in chosen workspaces.
- Added `showVSCodeLogo` to hide the small VS Code logo in the corner of the language icon.
- Clarified that `clientId` changes the name shown after "Playing", and added the steps to the README.

## [0.1.0] - 2026-11-03

First release.

- Shows the active file name, language (with icon), workspace name, and elapsed time on Discord.
- Switches to `Idling` when no file is open, or after VS Code has lost focus for `idleTimeoutMinutes`.
- With several windows, only the last focused window connects to Discord.
- Settings: `enabled`, `clientId`, `showFileName`, `showLanguage`, `showWorkspace`, `idleTimeoutMinutes`.
- Commands: **Discord Presence: Reconnect**, **Discord Presence: Toggle**.

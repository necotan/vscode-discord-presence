<h1 align="center">Discord Presence</h1>

<p align="center">
  <a href="README.md">English</a> | 日本語
</p>

<p align="center">
  編集中のファイル、言語、ワークスペースを Discord に表示する VS Code 拡張機能です。<br>
  ランタイムの依存パッケージはなく、Node.js の標準モジュールだけで Discord のローカル IPC と通信します。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/VS%20Code-1.144%2B-007ACC" alt="VS Code 1.144+">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Discord-Rich%20Presence-5865F2?logo=discord&logoColor=white" alt="Discord Rich Presence">
  <img src="https://img.shields.io/badge/Platform-Windows-0078D4" alt="Platform: Windows">
  <br>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green" alt="License: MIT"></a>
  <a href="https://github.com/necotan/vscode-discord-presence/releases/latest"><img src="https://img.shields.io/github/v/release/necotan/vscode-discord-presence?label=Release" alt="Latest release"></a>
</p>

## 機能

Discord のプロフィールに **Visual Studio Code をプレイ中** と表示され、次の内容が出ます。

- `Editing <ファイル名>`
- `In <ワークスペース名>`（フォルダ名か、`.code-workspace` ファイルの名前。未保存のマルチルートには名前がないため、保存するまでこの行は出ません）
- ファイルのアイコン（エクスプローラーの [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) と同じく、ファイル名から選びます。マウスを乗せると言語名）と、右下に VS Code のロゴ
- VS Code のウィンドウを開いてからの経過時間

ファイルを開いていないとき、または VS Code からフォーカスが外れて5分たったとき（時間は変更可。`idleEnabled` でオフにもできます）は `Idling` になります。

VS Code のウィンドウを複数開いている場合は、最後にフォーカスしたウィンドウの内容が表示されます。

ステータスバーの **Discord** で、ウィンドウごとの状態（Discord に表示中、Discord が見つからない、別のウィンドウを表示中、隠している、オフ）がわかります。マウスを乗せると説明が出て、クリックするとメニュー（オフ/オン、再接続、ログを開く、設定を開く）が出ます。要らない場合は、ステータスバーを右クリックして **Discord Presence** のチェックを外してください。

## 動作環境

- Windows
- Discord デスクトップアプリ（ブラウザ版の Discord には対応していません）
- VS Code 1.144 以降
- Discord の **ユーザー設定 > アクティビティのプライバシー** で、検出されたアクティビティの共有をオンにしてください。

Remote-SSH、WSL、Dev Containers でも使えます。拡張機能は、Discord が動いている手元の PC 側で動きます。

## インストール

Marketplace には公開していません。`.vsix` ファイルからインストールします。

1. `vscode-discord-presence-<バージョン>.vsix` を入手します（Releases ページから、または自分でビルド。[開発](#開発)を参照）。
2. VS Code でコマンドパレット（`Ctrl+Shift+P`）を開き、**Extensions: Install from VSIX...** を実行してファイルを選びます。

更新するときは、新しい `.vsix` を同じ手順でインストールします。アンインストールは拡張機能ビューから行います。

## 設定

| 設定 | 既定値 | 説明 |
|---|---|---|
| `discordPresence.enabled` | `true` | VS Code の作業内容を Discord に表示する |
| `discordPresence.clientId` | `""` | 自分で作った Discord アプリケーションの Application ID。「プレイ中」の名前を変えるときに使う。空なら組み込みのもの（「Visual Studio Code」）を使う |
| `discordPresence.showFileName` | `true` | ファイル名を表示する（オフのときは `Editing a file`） |
| `discordPresence.showLanguage` | `true` | 言語名とファイルのアイコンを表示する（オフのときは VS Code のロゴだけ） |
| `discordPresence.showVSCodeLogo` | `true` | ファイルのアイコンの右下に、小さな VS Code のロゴを表示する |
| `discordPresence.showWorkspace` | `true` | ワークスペース名を表示する |
| `discordPresence.hiddenWorkspaces` | `[]` | 表示を隠すワークスペースの名前かフォルダのパス（下を参照） |
| `discordPresence.hiddenWorkspaceMode` | `"hide"` | `hide` は何も表示しない。`mask` は `Editing a file` と VS Code のロゴだけを表示する |
| `discordPresence.idleEnabled` | `true` | VS Code からフォーカスが外れてしばらくたったら `Idling` にする。オフのときは最後のファイルを表示し続ける（ファイルを開いていないときは `Idling` になる） |
| `discordPresence.idleTimeoutMinutes` | `5` | VS Code からフォーカスが外れてから `Idling` にするまでの分数。`0` ですぐ。`idleEnabled` がオフのときは使わない |

経過時間は消せません。送らなかった場合でも、Discord が自分で数えて表示するためです。

### 特定のワークスペースで隠す

ユーザー設定の `discordPresence.hiddenWorkspaces` に、ワークスペースの名前かフォルダのパスを書きます。ワークスペース側には何も置かなくて済みます。

```json
"discordPresence.hiddenWorkspaces": ["school-report", "C:/work"],
"discordPresence.hiddenWorkspaceMode": "hide"
```

- `/` か `\` を含む項目はフォルダのパスとして扱い、その中のフォルダも隠れます（`C:/work` で `C:/work/app` も隠れる）。それ以外の項目はワークスペース名（「In」の後ろの名前）です。大文字と小文字は区別しません。`settings.json` では `\` を `\\` と書くか、`/` を使ってください。
- マルチルートのワークスペースでは、どれか1つのフォルダが一致すると、そのウィンドウ全体が隠れます。
- Remote-SSH、WSL、Dev Containers では、リモート側のパス（例: `/home/me/work`）を書きます。
- `hide`: そのウィンドウが最後にフォーカスしたウィンドウの間、Discord には何も表示されません。`mask`: ファイル名、言語、ワークスペース名を出さずに、`Editing a file` と VS Code のロゴだけを表示します。

### 「プレイ中」の名前を変える

表示される名前は、拡張機能が接続に使う Discord アプリケーションの名前です。別の名前にしたい場合は、次の手順で設定します。

1. [Discord Developer Portal](https://discord.com/developers/applications) で **New Application** を押し、表示したい名前（例: `VS Code`）でアプリケーションを作ります。
2. **General Information** の **Application ID** をコピーします。
3. `discordPresence.clientId` に貼り付けます。拡張機能が接続し直し、数秒で新しい名前に変わります。

Developer Portal でのほかの設定は不要です（アイコンは GitHub から読み込みます）。設定を空に戻すと「Visual Studio Code」に戻ります。

## コマンド

| コマンド | 説明 |
|---|---|
| **Discord Presence: Reconnect** | すぐに Discord へ接続し直す |
| **Discord Presence: Toggle** | `discordPresence.enabled` のオンとオフを切り替える（ワークスペースの設定に書かれていればそちら、なければユーザー設定） |
| **Discord Presence: Show Log** | ログを開く |

ログは **出力** パネルの **Discord Presence** で見られます。

## Discord に送る情報

送り先は、自分の PC で動いている Discord アプリだけです（ローカルの名前付きパイプ経由）。

- 開いているファイルの名前（例: `extension.ts`）
- 言語名
- ワークスペース名（フォルダ名か、`.code-workspace` ファイルの名前）
- ウィンドウを開いた時刻

フルパス、ファイルの中身、Git の情報などは送りません。表示される内容は、あなたの Discord プロフィールを見られる人すべてに見えます。見せたくないものは、上の設定で隠してください。

拡張機能自体はネットワーク通信をしません。アイコンは、Discord がこのリポジトリから GitHub 経由で読み込みます。

## 開発

### 技術スタック

- **Language**: [TypeScript](https://www.typescriptlang.org/)（`tsc` でコンパイル、バンドラーなし）
- **Platform**: [VS Code Extension API](https://code.visualstudio.com/api)
- **Discord Integration**: ローカル IPC 経由の Discord RPC（Node.js の `net` で Windows の名前付きパイプに接続）、ランタイム依存なし
- **Icons**: [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) と [devicon](https://github.com/devicons/devicon)（ヘッドレスの Chrome/Edge で PNG に変換し、raw.githubusercontent.com から配信）
- **Testing**: [Mocha](https://mochajs.org/) / [@vscode/test-cli](https://github.com/microsoft/vscode-test-cli) / [@vscode/test-electron](https://github.com/microsoft/vscode-test)
- **Linting**: [ESLint](https://eslint.org/) / [typescript-eslint](https://typescript-eslint.io/)
- **CI**: GitHub Actions（Windows）
- **Packaging**: [@vscode/vsce](https://github.com/microsoft/vscode-vsce)

### 前提条件

- Node.js と npm
- Discord デスクトップアプリ（起動しておく）

### 手順

```bash
npm install
npm run compile
```

VS Code で `F5` を押すと、拡張機能を読み込んだ拡張機能開発ホストが開きます。

### Git フック（変更をコミットする場合）

クローン後に一度だけ実行します。`pre-commit` が lint とビルドを、`commit-msg` が 1 行目の書式を検査します。

```bash
git config core.hooksPath .githooks
```

### npm スクリプト

| コマンド | 説明 |
|---|---|
| `npm run compile` | `tsc` で `out/` にビルドする |
| `npm run watch` | 変更のたびにビルドする |
| `npm run lint` | ESLint（警告も失敗にする）と `package.json` の整合性の検査 |
| `npm test` | 拡張機能ホストでユニットテストを実行する |
| `npm run generate:icons` | Material Icon Theme と devicon から `assets/icons/` の PNG と `src/fileIconMap.ts` を作り直す（Chrome または Edge が必要） |

### プロジェクト構成

```text
/
├── src/
│   ├── extension.ts         # エントリポイント（activate / deactivate、コマンドの登録）
│   ├── config.ts            # discordPresence.* の設定の読み込みと切り替え
│   ├── languages.ts         # 言語 ID から表示名への対応
│   ├── fileIconMap.ts       # ファイル名と拡張子からアイコンへの対応（Material Icon Theme から生成）
│   ├── statusBar.ts         # ステータスバーの項目とメニュー
│   ├── ipc/                 # Discord IPC（discordIpc.ts, frame.ts, getIpcPath.ts）
│   ├── presence/            # presenceController.ts, activityBuilder.ts, windowLeader.ts, hiddenWorkspaces.ts, workspaceName.ts, connectionStatus.ts, fileIcon.ts
│   └── test/                # ユニットテスト（*.test.ts）と fakeDiscord.ts（偽の Discord IPC サーバー）
├── assets/
│   └── icons/               # Discord が GitHub から読み込むアイコン（PNG）。material/ にファイルのアイコン、直下に vscode.png とライセンス
├── scripts/                 # generateIcons.mjs, checkManifest.mjs（package.json の整合性の検査）
├── docs/                    # 仕様書（requirements.md, discord-ipc.md）
├── .github/workflows/       # CI（Windows で npm test）
├── .githooks/               # pre-commit, commit-msg
├── .vscode/                 # F5 での起動とビルドのタスク
├── .vscodeignore            # .vsix に含めないファイル
├── .vscode-test.mjs         # npm test の設定
├── CHANGELOG.md
└── package.json             # 拡張機能のマニフェスト（設定、コマンド）
```

### パッケージ化

```bash
npx @vscode/vsce@4.0.0 package
```

### 仕様書

- [docs/requirements.md](docs/requirements.md): 表示のルール、設定、コマンド、複数ウィンドウの動き
- [docs/discord-ipc.md](docs/discord-ipc.md): この拡張機能での Discord IPC の使い方

## クレジット

- ファイルのアイコン: [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) 5.40.0、MIT ライセンス（[assets/icons/material/LICENSE-material-icon-theme.txt](assets/icons/material/LICENSE-material-icon-theme.txt)）を PNG に変換して使用しています。元になっているのは [Material Design Icons](https://pictogrammers.com/library/mdi/) と [Material Symbols](https://fonts.google.com/icons)（Apache License 2.0）です。
- VS Code のロゴ: [devicon](https://github.com/devicons/devicon) v2.17.0、MIT ライセンス（[assets/icons/LICENSE-devicon.txt](assets/icons/LICENSE-devicon.txt)）を PNG に変換して使用しています。
- 各ロゴは、それぞれの持ち主の商標です。Visual Studio Code は Microsoft の商標です。この拡張機能は Microsoft および Discord とは関係がなく、承認も受けていません。

## ライセンス

[MIT License](LICENSE)

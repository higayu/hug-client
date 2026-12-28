// main/parts/readfile/configHandler/index.js
const { notifySettingsChanged } = require('../settingsChanged');
const fs = require("fs");
const path = require("path");
const { app, BrowserWindow, dialog, shell } = require("electron");
const { getDataDir, getConfigPath } = require("../../utils/pathResolver");
const { DEFAULT_CONFIG, getDefaultConfig } = require("./defaultConfig");

const CONFIG_IPC_CHANNELS = [
  "app-lock-status",
  "app-lock-lock",
  "app-lock-unlock",
  "read-config",
  "save-config",
  "import-config-file",
  "open-config-folder",
];

// BrowserWindow ごとではなく、Electron アプリ全体で共有するロック状態。
// アプリを再起動したときは、ロック有効設定なら再度ロックされる。
let isAppLocked = true;

function notifyAppLockState(locked) {
  for (const browserWindow of BrowserWindow.getAllWindows()) {
    if (!browserWindow.isDestroyed()) {
      browserWindow.webContents.send("app-lock-state-changed", { locked });
    }
  }
}

function removeHandlerIfRegistered(ipcMain, channel) {
  try {
    ipcMain.removeHandler(channel);
  } catch (error) {
    console.warn(
      `⚠️ [Config IPC] ハンドラー解除失敗: ${channel}`,
      error?.message ?? error,
    );
  }
}

function handleConfigAccess(ipcMain) {
  for (const channel of CONFIG_IPC_CHANNELS) {
    removeHandlerIfRegistered(ipcMain, channel);
  }

  // Check the passcode in the main process; the lock screen only receives status.
  const readLockConfig = () => {
    const filePath = getConfigPath();
    return fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, "utf8"))
      : {};
  };
  ipcMain.handle("app-lock-status", () => {
    try {
      const config = readLockConfig();
      return { success: true, enabled: config.APP_LOCK_ENABLED === true,
        configured: typeof config.APP_LOCK_PASSCODE === "string" && config.APP_LOCK_PASSCODE.length > 0,
        locked: config.APP_LOCK_ENABLED === true && isAppLocked };
    } catch {
      return { success: false, error: "設定ファイルを読み込めませんでした。設定を確認してアプリを再起動してください。" };
    }
  });
  ipcMain.handle("app-lock-lock", () => {
    try {
      const config = readLockConfig();
      if (config.APP_LOCK_ENABLED !== true) return { success: true, locked: false };

      isAppLocked = true;
      notifyAppLockState(true);
      return { success: true, locked: true };
    } catch {
      return { success: false, error: "ロック設定を読み込めませんでした。" };
    }
  });
  ipcMain.handle("app-lock-unlock", (_event, passcode) => {
    try {
      const config = readLockConfig();
      const valid = config.APP_LOCK_ENABLED !== true ||
        (typeof passcode === "string" && passcode.length > 0 && passcode === config.APP_LOCK_PASSCODE);
      if (valid) {
        isAppLocked = false;
        notifyAppLockState(false);
      }
      return { success: valid };
    } catch {
      return { success: false };
    }
  });

  // ============================================================
  // 📖 config.json 読み込み
  // ============================================================
  ipcMain.handle("read-config", async () => {
    try {
      const filePath = getConfigPath();

      if (!fs.existsSync(filePath)) {
        // デフォルト設定を使用
        const defaultConfig = getDefaultConfig();
        
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

        fs.writeFileSync(filePath, JSON.stringify(defaultConfig, null, 2));
        return { success: true, data: defaultConfig };
      }

      const jsonData = JSON.parse(fs.readFileSync(filePath, "utf8"));
      
      // バージョンチェックやマイグレーションが必要な場合
      // 不足しているキーをデフォルト値で補完
      const completeData = { ...DEFAULT_CONFIG, ...jsonData };
      
      // 補完したデータを保存（必要に応じて）
      if (Object.keys(completeData).length !== Object.keys(jsonData).length) {
        fs.writeFileSync(filePath, JSON.stringify(completeData, null, 2), "utf8");
      }
      
      return { success: true, data: completeData };
    } catch (err) {
      console.error("❌ config読み込み失敗:", err);
      return { success: false, error: err.message };
    }
  });

  // ============================================================
  // 💾 config.json 保存
  // ============================================================
  ipcMain.handle("save-config", async (event, data) => {
    try {
      if (!data || typeof data !== "object") {
        console.error("❌ config.json保存失敗: データが無効です", data);
        return { success: false, error: "データが無効です。" };
      }

      // 必須フィールドが存在するかチェック
      const requiredFields = ['GEMINI_API_KEY', 'OLLAMA_URL', 'HUG_USERNAME'];
      const missingFields = requiredFields.filter(field => !(field in data));
      if (missingFields.length > 0) {
        console.warn(`⚠️ 必須フィールドが不足しています: ${missingFields.join(', ')}`);
        // 不足フィールドをデフォルト値で補完
        missingFields.forEach(field => {
          if (field in DEFAULT_CONFIG) {
            data[field] = DEFAULT_CONFIG[field];
          }
        });
      }

      const filePath = getConfigPath();
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
      notifySettingsChanged();

      return { success: true };
    } catch (err) {
      console.error("❌ config.json保存失敗:", err);
      return { success: false, error: err.message };
    }
  });

  // ============================================================
  // 📂 設定ファイルインポート
  // ============================================================
  ipcMain.handle("import-config-file", async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: "設定ファイルを選択してください (config.json または ini.json)",
        filters: [{ name: "JSONファイル", extensions: ["json"] }],
        properties: ["openFile"],
      });

      if (canceled || filePaths.length === 0) return { success: false };

      const selectedFile = filePaths[0];
      const fileName = path.basename(selectedFile);
      const destDir = getDataDir();
      const destPath = path.join(destDir, fileName);

      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      fs.copyFileSync(selectedFile, destPath);
      if (fileName === 'ini.json') require('../../../../../src/laravelApiClient').logout();
      notifySettingsChanged(fileName === 'ini.json');

      return { success: true, destination: destPath, fileName };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  // ============================================================
  // 📁 設定フォルダを開く
  // ============================================================
  ipcMain.handle("open-config-folder", async () => {
    try {
      const configDir = getDataDir();
      if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });
      await shell.openPath(configDir);
      return { success: true, path: configDir };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

module.exports = { handleConfigAccess };

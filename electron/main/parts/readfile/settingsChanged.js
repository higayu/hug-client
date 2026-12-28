const { BrowserWindow } = require('electron');

function notifySettingsChanged(serverChanged = false) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('app-settings-changed', { serverChanged });
  }
}

module.exports = { notifySettingsChanged };

// main/closeConfirmation.js
const fs = require("fs");
const { app, dialog } = require("electron");
const { getIniPath } = require("./parts/utils/pathResolver");

function isCloseConfirmationEnabled() {
  try {
    const ini = JSON.parse(fs.readFileSync(getIniPath(), "utf8"));
    return ini?.appSettings?.ui?.confirmOnClose !== false;
  } catch (error) {
    console.warn(
      "[closeConfirmation] ini.jsonを読み込めないため終了確認を表示します:",
      error?.message ?? error,
    );
    return true;
  }
}

function registerCloseConfirmation(mainWindow) {
  let shouldClose = false;
  let isShowingDialog = false;

  mainWindow.on("close", async (event) => {
    if (shouldClose || app.isQuittingForUpdate) return;
    if (!isCloseConfirmationEnabled()) return;

    event.preventDefault();

    if (isShowingDialog) return;
    isShowingDialog = true;

    try {
      const result = await dialog.showMessageBox(mainWindow, {
        type: "question",
        buttons: ["キャンセル", "終了"],
        defaultId: 0,
        cancelId: 0,
        title: "終了確認",
        message: "終了してもよろしいですか？",
        noLink: true,
      });

      if (result.response === 1) {
        shouldClose = true;
        mainWindow.close();
      }
    } finally {
      isShowingDialog = false;
    }
  });
}

module.exports = {
  registerCloseConfirmation,
};

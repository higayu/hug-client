# TypingLand学習記録: 複数施設・使用アカウント対応

Electron側は既存のスタッフJWT・閲覧専用IPCのまま。施設を変更しても、その施設への所属がある同一有効アカウントの記録を参照する。旧アカウントの保存・履歴はFilament管理者が管理する。Electronからアカウントを切り替えたりセーブ原本を書き換えたりはしない。

今回のLaravel補足パッチが必要。既存の /child-typing-land の応答に account_status（active / admin_required / unregistered）、typing_user_id（現在施設で選択されている有効アカウントIDまたはnull）、summary.save_origin（current_facility / other_facility / null）を追加。閲覧権限のない他施設のアカウントID・保存元PC名は返さない。

- 使用中の利用者IDと保存元が他施設かどうか表示する。
- アカウント未選択/施設未設定と、未登録を区別する。
- ステージ全ページ取得時に施設、児童、利用者ID、revision、時刻が一致することを検証する。アカウント切替時は取得エラーを表示し、再取得を案内する。
- 学習履歴ページ中に使用アカウントが変わった場合は1ページ目から表示し直す。
- 既存API/IPCパス、JWT権限、学習データの表示・ステージワールド分類は維持。

## 検証
```powershell
node --test scripts/tests/typing-land-ipc.test.cjs scripts/tests/typing-land-stage-progress.test.mjs
npm run build:preload
npm run build:renderer
```
Node単体テスト11件PASS（作成環境）。Electronの実ビルドとライブAPI・UIは未実施。

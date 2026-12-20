# AiRecordEditor リネーム版

## 適用先
hug-client-electron/renderer/src/components/common/AiContents/LaravelApiContent/

1. ZIP の LaravelApiContent フォルダを既存の同名フォルダに上書きする。
2. 親の LaravelApiContent/index.jsx は修正済み。

```jsx
import { AiRecordEditor } from "./AiRecordEditor";
```

```jsx
componentMap={AiRecordEditor}
```

3. 通常の Electron 開発起動コマンドで個人記録・専門的支援を確認する。
4. 旧 PromptBox への参照がないことを確認してから、旧フォルダが残っていれば削除する。
   他の AI プロバイダーの PromptBox は変更不要。

## 変更対象
- PromptBox → AiRecordEditor
- parts → components
- PersonalRecordPrompt → PersonalRecordEditor
- PersonalRecordPromptBox → PersonalRecordPromptSelector
- ProfessionalPrompt1 → ProfessionalSupportEditor
- ChildNotesTabs → ChildSupportPlanTabs
- ChildNotes → ChildSupportPlanContent

各 default export の React コンポーネント名は所属するディレクトリ名と一致。
AiRecordEditor/index.jsx はコンポーネントではなく AiRecordEditor を公開する登録モジュール。
personal / professional1 等の設定キー、props、送信・保存処理は変更していない。
getNotesColumn/index.js は空ファイルで、添付範囲内に参照がないため除外。
MemoInputBoxAPI は同梱せず、直前のレイアウト調整を維持する。
添付 ZIP 外の最新ソースおよび Electron 上での実行は未確認。

## コンポーネント整理
ChildSupportPlanContent の表示処理を ChildSupportPlanTabs/index.jsx に統合。メモ3（notes3）の表示条件・見た目は維持。
ZIP を上書き後、プロジェクト全体で旧ファイルへの参照がないことを確認して以下の旧フォルダを手動削除する。
- AiRecordEditor/components/getNotesColumn/
- AiRecordEditor/components/ChildSupportPlanTabs/ChildSupportPlanContent/
ZIP の上書きでは既存の不要フォルダは自動削除されない。

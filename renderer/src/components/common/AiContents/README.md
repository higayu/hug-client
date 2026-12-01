# WorkingPanel AiContents - AI入力の分離

AIに送信するテキストを以下の単位で分離します。

- 日付
- 児童ID
- 種別
  - personal
  - professional1

## 修正対象

- PersonalRecordPrompt/index.jsx
- ProfessionalPrompt1/index.jsx
- store/slices/aiChatSlice.js

## キー対応

- 個人記録: `AI_CHAT_TEXT_KEYS.PERSONAL`
- 専門的支援: `AI_CHAT_TEXT_KEYS.PROFESSIONAL_1`

これにより同じ日付・同じ児童でも個人記録と専門的支援のテキストエリアが互いに上書きされません。


## 支援計画の開閉

ChildNotesTabs は PlanNotesPanel の開閉に対応します。初期状態は閉じています。
`defaultExpanded={true}` で初期展開、`isExpanded` と `onExpandedChange(next, noteKey)` で親から制御できます。
非制御時は notes / notes2 ごとに開閉状態を保持します。折りたたみは表示のみで、既存のメモ通知・取得処理は変更しません。
先に Plan_expandable_notes.zip の PlanNotesPanel を適用してください。

## AIの選択の制限について

AI種別の権限制限は、次の2ファイルにある `BANSO_ROLE` 定数で切り替えます。

- `renderer/src/utils/aiModePolicy.js`
- `electron/main/parts/readfile/iniHandler/aiModePolicy.js`

```js
const BANSO_ROLE = true;
```

- `true`: 制限あり。Laravelの認証状態と管理ロールを確認し、権限がない利用者は `LaravelApi` に固定します。
- `false`: 制限なし。ロール判定を行わず、`src/aiModePolicy.json` の `allowedModes` にあるAIを全利用者が選択できます。

renderer側は画面表示と実行時のAI選択を制御し、Electron側は設定の読込・保存を制御します。片方だけ変更すると画面上の選択と保存結果が一致しなくなるため、両方の `BANSO_ROLE` は必ず同じ値にしてください。

許可するAIの一覧、管理ロール、権限がない場合のデフォルトAIは `src/aiModePolicy.json` で管理します。

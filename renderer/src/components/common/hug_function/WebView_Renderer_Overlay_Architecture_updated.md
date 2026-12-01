# 個人記録・専門的支援加算の WebView 操作と Renderer モーダル オーバーレイ設計

作成日：2026-12-01  
更新日：2026-12-01（個人記録のタブ切替時の表示制御を追加）  
対象：Hug banso-navi（Electron / React / WebAutomationV2）

## 1. 最重要事項

**「個人記録を入力」「専門的支援 入力」「下書き保存」などの独自ボタンと入力モーダルは、HUG の WebView 内の HTML に挿入しているのではない。Electron の Renderer 側の DOM に React コンポーネントを生成し、CSS で WebView の上に重ねて表示している。**

見た目は HUG のページ内にボタンがあるように見えるが、実際には別の DOM に属する。HUG 標準の入力欄・保存ボタンは WebView 側にあり、独自 UI とは区別する必要がある。

**Renderer 側の独立 UI は WebView を非表示にしても自動では消えない。対象 WebView の表示状態と独自 UI の表示状態を明示的に同期する必要がある。**

## 2. 全体構造

```text
Electron Renderer（親画面）
  document.body
  ├─ タブ・WebView コンテナ
  │   └─ <webview> ── HUG ページ（別の DOM）
  │                    ├─ HUG 標準の入力欄
  │                    └─ HUG 標準の下書き保存ボタン
  └─ 独自 UI 用 host <div>
      └─ React root
          ├─ 入力ボタン・下書き保存ボタン（fixed）
          └─ 入力モーダル（fixed、条件付き表示）

独自 UI のクリック
  → Renderer のイベントハンドラ
  → WebView 操作用ヘルパー
  → executeFlowV2
  → 対象 WebView 内でスクリプト実行
  → HUG の入力欄操作・標準保存ボタンのクリック
```

| 項目 | Renderer 側 | WebView 側 |
|---|---|---|
| DOM | Electron アプリの document | HUG ページの document |
| 独自ボタン・モーダル | React で生成 | 挿入しない |
| 入力欄 | 独自モーダルのフォーム | HUG 標準フォーム |
| 保存操作 | Flow を呼び出す | 標準保存ボタンをクリック |
| デザイン変更 | JSX / CSS | 独自 UI の変更は不要 |

## 3. React UI の生成方法

個人記録では `mountPersonalRecordControls()`、専門的支援では `mountProfessionalSupportControls()` が独立した React root を生成する。

個人記録の実装抜粋：

```jsx
const host = document.createElement('div')
host.dataset.personalRecordControls = webview.id
document.body.appendChild(host)
const root = createRoot(host)
```

この `document.body` は Renderer 側のもの。WebView 内の document.body ではない。専門的支援も同様に `host.dataset.professionalSupportControls = webview.id` を設定してマウントする。

対象 WebView を props として渡すことで、UI から操作対象を特定する。個人記録は独立 root のため親 React ツリーの Context をそのまま継承せず、Redux store を直接参照する実装もある。

### CSS による重ね合わせ

| UI | 個人記録 | 専門的支援（修正後） |
|---|---|---|
| 操作ボタン | `fixed right-5 bottom-5 z-[9000]` | `fixed right-5 top-1/2 z-[19000]` |
| モーダル | `fixed inset-0 z-[10000]` | `fixed inset-0 z-[20000]` |

`position: fixed` と `z-index` により親画面上に重ねる。モーダルの z-index は各操作ボタンより高い。個人記録では外側に `pointer-events-none`、操作部分に `pointer-events-auto` を指定している。

## 4. モーダルと操作ボタンの関係

モーダル管理コンポーネントは、モーダル本体だけでなく外側の操作ボタンも管理する。

```jsx
// 構造を説明するための簡略例
return (
  <>
    <div className="fixed right-5 bottom-5 z-[9000]">
      <button onClick={showModal}>個人記録を入力</button>
      <button onClick={saveDraft}>下書き保存</button>
    </div>
    {open && <div>{/* モーダル本体 */}</div>}
  </>
)
```

`open` が false になっても外側のボタンは残る。モーダルを閉じることと React root を破棄することは別の操作である。

専門的支援加算では今回、この外側の下書き保存ボタンを追加した。モーダル表示中・処理中・送信後は外側の保存ボタンを無効にする。

## 5. Flow と DOM 操作

| 機能 | 個人記録 | 専門的支援加算 |
|---|---|---|
| Flow ID | 39 | 25 |
| flow_key | `personal_record_dom_edit` | `professional_support_draft_save` |
| 操作ヘルパー | `personalRecordWebview.js` | `professionalSupportWebview.js` |

両 Flow は `open`、`read`、`write`、`draft`、`write_draft` に対応する。専門的支援のヘルパーでは次のように対象 WebView を明示する。

```js
await executeFlowV2('professional_support_draft_save', {
  action, childId, staffId, facilityId, dateStr,
  startTime, endTime, title, contents
}, { webview })
```

Flow 25 のスクリプトは `helpers.executeInWebview()` を使って HUG 側の DOM を操作する。保存時は `button.save[value="draft"]` を取得してクリックする。Flow 39 も HUG 側の標準保存ボタンを検索してクリックする。

独自 UI のクリックそのものと、HUG への保存リクエストは同一ではない。入力欄への反映だけでは保存されず、標準保存ボタンのクリックによって HUG 側の保存処理が開始される。クリック成功だけでサーバーへの保存完了が保証されるわけではないため、HUG 画面で結果を確認する。

## 6. 下書き保存の処理

### 個人記録

`saveDraft()` はモーダルが開いている場合のみモーダルの内容を組み立てて `writePersonalRecord()` で反映する。その後 `clickPersonalRecordDraft()` を呼ぶ。閉じている場合は書き戻しを行わず、現在の HUG 入力欄を保存する。

### 専門的支援加算（今回の修正）

外側のボタンは `saveCurrentDraft()` を呼び出す。

1. `lock.current` と `submitted` で重複操作を防止する。
2. `isEditPage()` で編集ページを確認する。
3. `readProfessionalSupport()` で現在の HUG 入力値を取得する。
4. `facilityVerified` を確認する。確認できない場合は手動保存を案内する。
5. `clickProfessionalSupportDraft(webview, {...data, ...current})` を実行する。
6. Flow 25 の `draft` が入力値を再確認し、HUG 標準保存ボタンをクリックする。
7. 送信済み状態にし、HUG 画面で結果確認を促す。

**モーダル外の保存では、モーダルに残った古い値で HUG の入力欄を上書きしない。** モーダル内の「反映して下書き保存」は `writeProfessionalSupportDraft()`（`write_draft`）を利用する。専門＋の登録は別操作であり、この保存処理では実行しない。

## 7. UI のライフサイクル

```text
タブ作成・WebView 作成
  → did-finish-load
  → Flow の初期設定（open）
  → mount...Controls()
  → 操作ボタン・モーダル表示
  → モーダルを閉じる（外側ボタンは残る）
  → 別タブへ切替（独自 UI を非表示、React state は保持）
  → 対象タブへ戻る（独自 UI を再表示）
  → タブを閉じる / WebView が DOM から削除される
  → destroy()
  → React root.unmount() / host.remove()
```

両実装とも `MutationObserver` で WebView の切断を監視し、タブの閉じる操作でも `destroy()` を呼ぶ。ページ読み込み開始時はモーダルを閉じる。

専門的支援は従来から WebView の表示状態を監視していた。今回、個人記録にも同等の表示制御を追加した。

### 7.1 発生した不具合と原因

個人記録のタブから別のタブへ切り替えても、「個人記録を入力」「下書き保存」ボタンが残ってしまう。専門的支援加算では正常に非表示になる。

共通の `activateTab.js` は WebView の `hidden` クラスを切り替えるが、独自 UI の host は `document.body` に追加された別要素であり、WebView の子要素ではない。したがって WebView の非表示は独自 UI に伝播しない。`z-index` の変更だけでは解決しない。

| 項目 | 個人記録（修正前） | 個人記録（修正後） | 専門的支援 |
|---|---|---|---|
| WebView の削除監視 | あり | あり | あり |
| 表示状態の監視 | なし | あり | あり |
| 別タブで独自 UI を非表示 | 不可 | 対応 | 対応 |
| 対象タブに戻った際の再表示 | 未対応 | 対応 | 対応 |

### 7.2 実装内容

変更対象：`PersonalRecord/OpenPersonalRecord/PersonalRecordModal.jsx` のみ。

対象 WebView の接続状態、hidden クラス、CSS の表示状態、描画領域を確認する。

```js
function isWebviewVisible(webview) {
  if (!webview.isConnected || webview.classList.contains('hidden')) return false
  const style = getComputedStyle(webview)
  return style.display !== 'none' && style.visibility !== 'hidden' && webview.getClientRects().length > 0
}
```

`PersonalRecordControls` 内で表示状態を保持し、属性変更を監視する。

```jsx
const [active, setActive] = useState(() => isWebviewVisible(webview))

useEffect(() => {
  const sync = () => setActive(isWebviewVisible(webview))
  const observer = new MutationObserver(sync)
  const tabs = document.getElementById('tabs')
  if (tabs) observer.observe(tabs, { attributes: true, subtree: true })
  observer.observe(webview, { attributes: true })
  const timer = setInterval(sync, 250)
  sync()
  return () => {
    observer.disconnect()
    clearInterval(timer)
  }
}, [webview])
```

通常は MutationObserver で変更を検知し、250ms 間隔の確認を補助として使用する。コンポーネントの破棄時には監視とタイマーを解除する。

すべての Hooks の呼び出しより後、JSX の return の直前に次の判定を追加する。

```jsx
if (!active) return null
```

操作ボタンだけでなく、モーダルと通知メッセージも非表示になる。React root 自体は破棄しないため、親コンポーネントの state（入力値や open など）は保持される。ただし描画されなくなる子コンポーネントの内部 state は保持されるとは限らない。また、非表示化は実行中の非同期処理をキャンセルするものではない。

### 7.3 非表示と破棄の区別

| 操作 | 独自 UI | React root |
|---|---|---|
| モーダルを閉じる | 外側ボタンは残る（対象タブ表示中） | 維持 |
| 別タブへ切替 | 全体を非表示 | 維持 |
| 対象タブへ戻る | 再表示 | 維持 |
| タブを閉じる | 削除 | unmount / host.remove |

共通タブ管理、専門的支援側、Flow 25・39、Laravel 側は今回変更しない。Flow の再公開も不要。

### 7.4 動作確認項目（実機確認用）

- [ ] 個人記録タブで入力・下書き保存ボタンが表示される。
- [ ] 別タブへ切り替えるとボタン・モーダル・通知が消える。
- [ ] 元のタブへ戻ると再表示され、入力途中の親 state が保持される。
- [ ] 複数の個人記録タブで独自 UI が重複しない。
- [ ] タブを閉じると host が削除され、監視とタイマーも解除される。
- [ ] 入力・下書き保存が従来どおり動作する。
- [ ] 専門的支援加算の表示制御に影響がない。

## 8. 今後の開発時の判断基準

| 変更内容 | 主な修正箇所 |
|---|---|
| 独自ボタン追加・色・配置 | Renderer の Modal.jsx |
| モーダルの入力項目・状態管理 | Renderer の Modal.jsx |
| タブ切替時の独自 UI 表示制御 | Renderer の Modal.jsx（active 判定・監視） |
| UI 破棄 | Renderer の mount 処理・タブ管理 |
| HUG 側の入力欄や保存セレクター変更 | Flow スクリプト |
| 新しい DOM 操作の追加 | Flow と操作ヘルパー |

既存 Flow の操作を呼び出すだけなら、独自ボタンの追加のために Flow を再公開する必要はない。今回の専門的支援の修正もその例である。

独自 UI の DOM は HUG 側の開発者ツールではなく Renderer 側で調査する。HUG の入力欄・標準保存ボタンは WebView 側で調査する。複数タブでは操作対象の WebView、児童・施設・職員・日付を保持し、現在の別タブの選択値と混同しないようにする。

**今後の実装ルール：** Renderer 側で WebView に重ねる独自 UI は、対象 WebView の表示状態との同期、非表示時の操作防止、タブ削除時の破棄と監視解除を必須仕様とする。

## 9. 関連ファイル・確認資料

Renderer の `renderer/src/components/common/hug_function/` 配下：

```text
PersonalRecord/OpenPersonalRecord/
  index.js
  PersonalRecordModal.jsx
  parts/personalRecordWebview.js
ProfessionalSupport/OpenProfessionalSupport/
  index.jsx
  ProfessionalSupportModal.jsx
  parts/professionalSupportWebview.js
```

確認した資料：

- `Archive_20261201_130805.zip`（修正前のソース）
- `ProfessionalSupport_draft_save_patch.zip`（今回の修正後の専門的支援 UI）
- `hug_flow_39_published.zip`（個人記録）
- `hug_flow_25_published(1).zip`（専門的支援）

- `PersonalRecord_tab_visibility_patch.zip`（個人記録のタブ切替対応。追加コードを静的確認済み）

本資料は上記ソースの静的確認に基づく。専門的支援の下書き保存ボタンについては実機で改善されたとの報告があるが、今回の個人記録のタブ切替修正については実機確認結果は未報告であり、資料作成時に改めて HUG へのログイン・保存試験や複数タブの動作試験は実施していない。図と簡略コードは構造説明用である。

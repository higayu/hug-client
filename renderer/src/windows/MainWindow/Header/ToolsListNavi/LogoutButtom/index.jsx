import { useState } from 'react'
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/24/outline'

import { useToast } from '@/utils/notifications.jsx'
import { HUG_WEBVIEW_ID } from '@/components/WebViewPanel/HugWebview'
import {
  HUG_AUTOMATION_HOME_URL,
  HUG_AUTOMATION_WEBVIEW_ID,
} from '@/components/WebViewPanel/HugAutomationWebview'

const HUG_LOGOUT_URL = 'http://www.hug-ayumu.link/hug/wm/sysLogout.php'

export default function LogoutButtom({ onLogout, className = '' }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const { showSuccessToast, showErrorToast } = useToast()

  const handleLogout = async () => {
    if (isLoggingOut) return

    onLogout?.()
    setIsLoggingOut(true)

    try {
      const automationWebview = document.getElementById(
        HUG_AUTOMATION_WEBVIEW_ID,
      )
      const hugWebview = document.getElementById(HUG_WEBVIEW_ID)

      if (typeof automationWebview?.loadURL !== 'function') {
        throw new Error('ログアウト処理用のWebViewが見つかりません')
      }

      if (typeof hugWebview?.reload !== 'function') {
        throw new Error('HUGのWebViewが見つかりません')
      }

      // 表示中の画面を保ったまま、同じElectron sessionを使う
      // 自動処理用WebViewからGETでログアウトする。
      await automationWebview.loadURL(HUG_LOGOUT_URL)

      // sysLogout.php上にはログインフォームがないため、次回の自動ログインに備えて
      // HUGホームへ移動し、未ログイン時のログイン画面を読み込んでおく。
      await automationWebview.loadURL(HUG_AUTOMATION_HOME_URL)

      // ログアウト後のCookie状態を表示用WebViewへ反映する。
      hugWebview.reload()
      showSuccessToast('HUGからログアウトしました')
    } catch (error) {
      console.error('[LogoutButtom] HUGログアウトエラー:', error)
      showErrorToast(error?.message || 'HUGからのログアウトに失敗しました')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <button
      id="hug-logout"
      type="button"
      role="menuitem"
      onClick={handleLogout}
      disabled={isLoggingOut}
      className={className}
    >
      <ArrowRightStartOnRectangleIcon
        className="h-4 w-4 flex-shrink-0 text-white"
        aria-hidden="true"
      />
      <span>{isLoggingOut ? 'ログアウト中...' : 'HUGログアウト'}</span>
    </button>
  )
}

export { HUG_LOGOUT_URL }

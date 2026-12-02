import { useCallback, useEffect, useState } from 'react';
import { ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';
import { isHugLoggedIn } from '@/hooks/useHugCache/isHugLoggedIn.js';
import {
  HUGVIEW_ID,
  HUG_AUTOMATION_WEBVIEW_ID,
} from '@/hooks/useHugCache/getHugCache.js';

import { useHugActions } from '@/hooks/useHugActions';
import { useDispatch } from 'react-redux';
import {
  clearLaravelAuthentication,
  setLaravelAuthentication,
} from '@/store/slices/authSlice';

function useAutoLogin() {
  const { handleLogin } = useHugActions();
  const dispatch = useDispatch();

  return useCallback(async ({
    webviewId = null,
    refreshVisibleWebview = false,
  } = {}) => {
    try {
      const res = await window.electronAPI.jwtAutoLogin();

      if (!res?.success) {
        dispatch(clearLaravelAuthentication());

        console.error(
          'Laravel認証失敗:',
          res?.message,
          res?.error
        );

        return;
      }

      void 0;

      dispatch(
        setLaravelAuthentication({
          user: res?.user ?? res?.data?.user ?? null,
          authenticated: res?.meta?.authenticated === true,
        })
      );

      const targetWebviewId = webviewId ?? HUG_AUTOMATION_WEBVIEW_ID;
      const loginStarted = await handleLogin({ webviewId: targetWebviewId });

      if (!loginStarted) {
        return false;
      }

      const automationWebview = document.getElementById(targetWebviewId);
      const loggedIn = automationWebview
        ? await isHugLoggedIn(automationWebview)
        : false;

      if (!loggedIn) {
        console.error('HUGログイン確認に失敗しました');
        return false;
      }

      if (refreshVisibleWebview && targetWebviewId !== HUGVIEW_ID) {
        const visibleWebview = document.getElementById(HUGVIEW_ID);

        if (typeof visibleWebview?.reload !== 'function') {
          console.error('表示用のHUG WebViewが見つかりません');
          return false;
        }

        // 裏WebViewで更新された共通sessionのCookieを、表示中の画面へ反映する。
        visibleWebview.reload();
      }

      return true;
    } catch (error) {
      dispatch(clearLaravelAuthentication());

      console.error(
        '自動ログイン処理中にエラーが発生しました:',
        error
      );
    }
  }, [dispatch, handleLogin]);
}

/**
 * App から通知される起動時の自動ログインを常時待ち受ける。
 */
export function StartupAutoLoginListener() {
  const handleAutoLogin = useAutoLogin();

  useEffect(() => {
    const handleStartupAutoLogin = (event) => {
      handleAutoLogin({
        webviewId: event?.detail?.webviewId ?? HUG_AUTOMATION_WEBVIEW_ID,
      });
    };

    document.addEventListener(
      'hug-startup-auto-login',
      handleStartupAutoLogin
    );

    return () => {
      document.removeEventListener(
        'hug-startup-auto-login',
        handleStartupAutoLogin
      );
    };
  }, [handleAutoLogin]);

  return null;
}

export default function AutoLoginButton({ className = '' }) {
  const handleAutoLogin = useAutoLogin();
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleClick = async () => {
    if (isLoggingIn) return;

    setIsLoggingIn(true);

    try {
      await handleAutoLogin({
        webviewId: HUG_AUTOMATION_WEBVIEW_ID,
        refreshVisibleWebview: true,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <button
      id="loginBtn"
      type="button"
      onClick={handleClick}
      disabled={isLoggingIn}
      className={`flex items-center justify-center gap-2 ${className}`}
      aria-label="自動ログイン"
    >
      <ArrowRightOnRectangleIcon
        className="h-5 w-5 shrink-0"
        aria-hidden="true"
      />

      <span>{isLoggingIn ? 'ログイン中...' : 'Login'}</span>
    </button>
  );
}

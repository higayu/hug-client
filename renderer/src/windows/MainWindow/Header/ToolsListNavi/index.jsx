import {
  AdjustmentsHorizontalIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

import { useSelector } from 'react-redux';

import { useToast } from '@/utils/notifications.jsx';
import { useAppState } from '@/AppStateContext';
import { useTabs } from '@/hooks/useTabs';
import { useHugActions } from '@/hooks/useHugActions';

import { selectFacilityId } from '@/store/slices/appStateSlice';

import PortalDropdown from '@/components/ui/PortalDropdown';

import ServerConnectButton from '@/components/common/Synchronization/ServerConnectButton';
import DataBaseButton from '@/components/common/Synchronization/DataBaseButton';
import OpenProfessionalSupportButton from './OpenProfessionalSupportButton';
import AutoLoginButton from '@/components/AutoLoginButton';
import SleepButton from '@/components/common/Synchronization/SleepButton';
import LogoutButtom from './LogoutButtom';

export default function ToolsListNavi({
  className = '',
}) {
  const { showInfoToast } = useToast();
  const { DEBUG_FLG } = useAppState();

  const facilityId = useSelector(
    selectFacilityId,
  );

  const { clearActiveWebviewCache } =
    useTabs();

  const { handleGetUrl } =
    useHugActions();

  /**
   * WebViewキャッシュ削除
   */
  const handleClearWebviewCache =
    async (closeMenu) => {
      closeMenu();

      try {
        const result =
          await clearActiveWebviewCache();

        showInfoToast(
          result
            ? '🧹 キャッシュ削除完了！'
            : '⚠ キャッシュの削除に失敗しました',
        );
      } catch (error) {
        console.error(
          '[ToolsListNavi] WebViewキャッシュ削除エラー:',
          error,
        );

        showInfoToast(
          '⚠ キャッシュの削除に失敗しました',
        );
      }
    };

  /**
   * 現在のURLを取得
   */
  const handleGetUrlClick =
    async (closeMenu) => {
      closeMenu();

      try {
        await handleGetUrl();
      } catch (error) {
        console.error(
          '[ToolsListNavi] URL取得エラー:',
          error,
        );
      }
    };

  /**
   * デベロッパーツールを開く
   */
  const handleOpenDevTools = (
    closeMenu,
  ) => {
    closeMenu();

    try {
      window.api?.openDevTools?.();
    } catch (error) {
      console.error(
        '[ToolsListNavi] DevTools起動エラー:',
        error,
      );
    }
  };

  return (
    <PortalDropdown
      id="tools-list-menu"
      ariaLabel="ツールメニュー"
      align="start"
      menuClassName="
        max-h-[400px]
        min-w-[220px]
        max-w-[calc(100vw-16px)]
        overflow-hidden
        overflow-y-auto
        bg-white
        shadow-lg
      "
      trigger={({
        isOpen,
        triggerRef,
        toggleMenu,
        menuId,
      }) => (
        <nav
          className={`
            relative
            z-[1001]
            ml-0
            inline-block
            min-w-fit
            flex-shrink-0
            ${className}
          `}
          aria-label="ツール"
        >
          <button
            ref={triggerRef}
            id="panel-btn"
            type="button"
            onClick={toggleMenu}
            className="
              relative
              z-[1002]
              flex
              cursor-pointer
              items-center
              gap-2
              whitespace-nowrap
              border-none
              bg-[#515152]
              px-3
              py-1.5
              text-sm
              text-white
              transition-colors
              hover:bg-[#2196f3]
              focus:bg-[#2196f3]
              focus:outline-none
            "
            aria-haspopup="menu"
            aria-expanded={isOpen}
            aria-controls={
              isOpen
                ? menuId
                : undefined
            }
          >
            <AdjustmentsHorizontalIcon
              className="
                h-5
                w-5
                flex-shrink-0
                text-white
              "
              aria-hidden="true"
            />

            <span>ツール</span>

            <span
              className={`
                inline-block
                text-xs
                opacity-80
                transition-transform
                ${
                  isOpen
                    ? 'rotate-180'
                    : ''
                }
              `}
              aria-hidden="true"
            >
              ▾
            </span>
          </button>
        </nav>
      )}
    >
      {({ closeMenu }) => (
        <ul className="m-0 list-none p-0 py-1">
          <li className="m-0 p-0">
            <LogoutButtom
              onLogout={closeMenu}
              className="flex w-full cursor-pointer items-center gap-2 border-none bg-red-600 px-4 py-2 text-left text-sm text-white transition-colors hover:bg-red-800 focus:bg-red-800 focus:outline-none disabled:cursor-wait disabled:opacity-50"
            />
          </li>
          <li className="m-0 p-0">
            <SleepButton 
              onSleep={closeMenu}
              role="menuitem"
              className='flex w-full items-center gap-2 border-none bg-slate-600 px-4 py-2 text-left text-sm text-white hover:bg-slate-800 focus:bg-slate-800 disabled:opacity-50'
            />
          </li> 
          <li className="m-0 p-0">
            <button
              id="cash-Clear"
              type="button"
              role="menuitem"
              onClick={() => {
                handleClearWebviewCache(
                  closeMenu,
                );
              }}
              className="
                flex
                w-full
                cursor-pointer
                items-center
                gap-2
                border-none
                bg-green-600
                px-4
                py-2
                text-left
                text-sm
                text-white
                transition-colors
                hover:bg-green-900
                focus:bg-green-900
                focus:outline-none
              "
            >
              <TrashIcon
                className="
                  h-4
                  w-4
                  flex-shrink-0
                  text-white
                "
                aria-hidden="true"
              />

              <span>
                WebViewのキャッシュクリア
              </span>
            </button>
          </li>
          <li className="m-0 p-0">
            {/* 自動ログイン */}
            <AutoLoginButton 
              className="
                flex
                w-full
                cursor-pointer
                items-center
                gap-2
                border-none
                bg-blue-400
                px-4
                py-2
                text-left
                text-sm
                text-white
                transition-colors
                hover:bg-blue-500
                focus:outline-none
              "
            />
          </li>
          <li className="m-0 p-0">
            <OpenProfessionalSupportButton />
          </li>
          <li
            className="m-0 p-0"
            onClick={closeMenu}
          >
            <DataBaseButton
              className="w-full py-2"
            />
          </li>

          {DEBUG_FLG && (
            <>
              <li
                className="m-0 p-0"
                onClick={closeMenu}
              >
                <ServerConnectButton
                  className="w-full py-2"
                />
              </li>

              <li className="m-0 p-0">
                <button
                  id="devtools"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleOpenDevTools(
                      closeMenu,
                    );
                  }}
                  className="
                    w-full
                    cursor-pointer
                    whitespace-nowrap
                    border-none
                    bg-[#515152]
                    px-4
                    py-2
                    text-white
                    transition-colors
                    hover:bg-[#2196f3]
                    focus:bg-[#2196f3]
                    focus:outline-none
                  "
                >
                  デベロッパー
                </button>
              </li>
            </>
          )}
        </ul>
      )}
    </PortalDropdown>
  );
}

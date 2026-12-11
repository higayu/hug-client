import { Download, User } from 'lucide-react';
import { saveAs } from 'file-saver';
import { useToast } from '@/utils/notifications.jsx';
import CatBot from '../../../CatBot';

export default function MessageList({ messages, messagesEndRef }) {
  const { showErrorToast } = useToast();

  const saveMessage = (message) => {
    try {
      const date = new Date();
      const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}${String(date.getSeconds()).padStart(2, '0')}`;
      const id = String(message.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
      const blob = new Blob([message.text], { type: 'text/markdown;charset=utf-8' });
      saveAs(blob, `ai-chat-${timestamp}-${id}.md`);
    } catch (error) {
      showErrorToast('Markdownファイルを保存できませんでした。');
    }
  };

  return (
    <div className="flex flex-col gap-4 px-4 py-5">
      {messages.map((message) => {
        const isAi = message.sender === 'ai';

        return (
          <div
            key={message.id}
            className={`flex w-full items-end gap-2 ${
              isAi ? 'justify-start' : 'justify-end'
            }`}
          >
            {/* AIアイコン */}
            {isAi && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100">
                <CatBot className="h-6 w-6" />
              </div>
            )}

            {/* メッセージ */}
            <div
              className={`
                max-w-[75%]
                whitespace-pre-wrap
                break-words
                px-4
                py-2.5
                text-sm
                leading-relaxed
                shadow-sm
                ${
                  isAi
                    ? 'rounded-2xl rounded-bl-md border border-slate-200 bg-white text-slate-800'
                    : 'rounded-2xl rounded-br-md bg-sky-600 text-white'
                }
              `}
            >
              <div>{message.text}</div>
              {isAi && message.status !== 'pending' && message.status !== 'error' && message.text?.trim() && (
                <div className="mt-2 flex justify-end border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => saveMessage(message)}
                    aria-label="このメッセージをMarkdownファイルで保存"
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
                  >
                    <Download size={14} aria-hidden="true" />
                    .mdで保存
                  </button>
                </div>
              )}
            </div>

            {/* ユーザーアイコン */}
            {!isAi && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                <User size={20} />
              </div>
            )}
          </div>
        );
      })}

      <div ref={messagesEndRef} />
    </div>
  );
}

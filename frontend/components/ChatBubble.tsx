import type { Message } from '../lib/useConversation';

const formatTime = (date: string) =>
  new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ChatBubble({ message, author, showRead }: { message: Message; author: string | null; showRead: boolean }) {
  return (
    <li className={`flex max-w-[85%] flex-col gap-1 sm:max-w-[70%] ${author ? 'items-start self-start' : 'items-end self-end'}`}>
      <span className="sr-only">{author ?? 'Vous'} :</span>
      <p className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-6 [overflow-wrap:anywhere] ${author ? 'border border-zinc-200 bg-white' : 'bg-zinc-900 text-white'}`}>
        {message.text ?? <em>Ce message ne peut plus être lu.</em>}
      </p>
      <p className="px-1 text-xs text-zinc-600">
        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
        {showRead && ' · Lu'}
      </p>
    </li>
  );
}

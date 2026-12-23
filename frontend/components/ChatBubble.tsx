import { CheckCheck } from 'lucide-react';
import type { Message } from '../lib/useConversation';

const formatTime = (date: string) =>
  new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ChatBubble({ message, author, showRead }: { message: Message; author: string | null; showRead: boolean }) {
  return (
    <li className={`flex max-w-[85%] flex-col gap-1 sm:max-w-[70%] ${author ? 'items-start self-start' : 'items-end self-end'}`}>
      <span className="sr-only">{author ?? 'Vous'} :</span>
      <p className={`whitespace-pre-wrap rounded-modal px-4 py-2.5 leading-6 [overflow-wrap:anywhere] ${author ? 'rounded-bl-control bg-mist' : 'rounded-br-control bg-primary text-white'}`}>
        {message.text ?? <em>Ce message ne peut plus être lu.</em>}
      </p>
      <p className="flex items-center gap-2 px-1 text-xs text-muted">
        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
        {showRead && <span className="inline-flex items-center gap-1 font-semibold text-primary"><CheckCheck aria-hidden="true" className="h-4 w-4" />Lu</span>}
      </p>
    </li>
  );
}

import { useState } from 'react';
import { Icon } from '@/components/primitives/Icon';

interface Props {
  placeholder: string;
  big?: boolean;
  disabled?: boolean;
  onSend: (text: string) => void;
}

export function ChatInput({ placeholder, big, disabled, onSend }: Props) {
  const [v, setV] = useState('');
  const submit = () => {
    const t = v.trim();
    if (!t) return;
    onSend(t);
    setV('');
  };
  return (
    <div className={'chat-input ' + (big ? 'chat-input--big' : '')}>
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        rows={big ? 2 : 1}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <button disabled={disabled || !v.trim()} aria-label="send" onClick={submit}>
        <Icon name="paper-plane-tilt" size={12} color="currentColor" />
      </button>
    </div>
  );
}

import { useState } from 'react';
import { Icon } from '@/components/primitives/Icon';

export function MicroInput({ placeholder, onSend }: { placeholder: string; onSend?: (text: string) => void }) {
  const [v, setV] = useState('');
  const submit = () => {
    const t = v.trim();
    if (!t) return;
    onSend?.(t);
    setV('');
  };
  return (
    <div className="micro-input" onClick={(e) => e.stopPropagation()}>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <button className="micro-send" disabled={!v.trim()} aria-label="send" onClick={submit}>
        <Icon name="paper-plane-tilt" size={11} color="currentColor" />
      </button>
    </div>
  );
}

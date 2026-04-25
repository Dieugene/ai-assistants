import type { ChatMessage, Domain } from '@/types/domain';
import { childrenOf } from '@/utils/layout';
import { FocusChat } from '@/components/chat/FocusChat';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';

interface Props {
  domain: Domain;
  allDomains: Domain[];
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}

export function DomainCanvas({ domain, allDomains, messages, streaming, onSend, onClose }: Props) {
  const children = childrenOf(allDomains, domain.id);
  const scopeChip =
    domain.parent_id && domain.parent_id !== 'global-assistant'
      ? `${domain.parent_id}/${domain.id}`
      : domain.id;

  // Render domain name with the LAST word italicised as accent (display flair).
  const words = domain.name.split(' ');
  return (
    <div
      className="domain-canvas"
      role="dialog"
      aria-modal="true"
      data-screen-label={`canvas-${domain.id}`}
      onClick={(e) => e.stopPropagation()}
    >
      <header className="domain-canvas-head">
        <h1 className="domain-canvas-title">
          {words.map((word, i) =>
            i === words.length - 1 ? (
              <em key={i}>{word}</em>
            ) : (
              <span key={i}>{word} </span>
            ),
          )}
        </h1>
        <button
          className="domain-canvas-close"
          onClick={onClose}
          aria-label="Close"
          title="Esc — закрыть"
        >
          ×
        </button>
      </header>
      <div className="domain-canvas-body">
        <aside className="domain-canvas-sidebar">
          <ContinuityNote>{domain.continuity}</ContinuityNote>
          <ResourceRow domain={domain} />
          <SessionButtons
            sessions={domain.sessions}
            shared={domain.sessionShared ?? null}
          />
          {children.length > 0 && (
            <div className="domain-canvas-children">
              <h3 className="canvas-section-title">subdomains</h3>
              {children.map((c) => (
                <div key={c.id} className="canvas-child-card">
                  <div className="canvas-child-name">{c.name}</div>
                  <div className="canvas-child-continuity">{c.continuity}</div>
                </div>
              ))}
            </div>
          )}
        </aside>
        <main className="domain-canvas-main">
          <FocusChat
            messages={messages}
            streaming={streaming}
            onSend={onSend}
            placeholder="что в фокусе?"
            scopeChip={scopeChip}
          />
        </main>
      </div>
    </div>
  );
}

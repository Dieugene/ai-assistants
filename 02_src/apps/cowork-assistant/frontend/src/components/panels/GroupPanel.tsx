import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { Icon } from '@/components/primitives/Icon';
import { MicroInput } from '@/components/primitives/MicroInput';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';
import { FocusChat } from '@/components/chat/FocusChat';
import { childrenOf, scopeChipFor } from '@/utils/layout';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  onExpand?: () => void;
  /** Полный список доменов — нужен для построения детей через parent_id. */
  allDomains: Domain[];
}

export function GroupPanel({ domain, focused, messages, streaming, onSend, onExpand, allDomains }: Props) {
  const scopeChip = scopeChipFor(domain);
  // Дети группы строятся теперь от плоского списка по parent_id, а не из
  // унаследованного поля domain.children (см. types/domain.ts).
  const children = childrenOf(allDomains, domain.id);
  // Если группа в фокусе И у неё есть дети → они «рассыпаются» как scatter
  // siblings снаружи (см. utils/layout.ts activeContext). Внутри focused-панели
  // sub-grid не рендерим — children уже отдельные плитки в canvas.
  const scatterChildren = focused && children.length > 0;

  return (
    <div className="panel panel--group">
      <PanelHead
        domain={domain}
        extra={<span className="panel-eyebrow">domain group · {children.length} sub</span>}
        onExpand={focused ? onExpand : undefined}
      />
      {focused ? (
        <div className="panel-focused-grid panel-focused-grid--group">
          <div className="focused-chat-col">
            <FocusChat
              messages={messages}
              streaming={streaming}
              onSend={onSend}
              placeholder="что в фокусе?"
              scopeChip={scopeChip}
            />
          </div>
          <div className="focused-meta-col">
            <ContinuityNote>{domain.continuity}</ContinuityNote>
            <ResourceRow domain={domain} />
            <SessionButtons shared={domain.sessionShared ?? null} />
            {!scatterChildren && children.length > 0 && (
              <div className="sub-grid sub-grid--expanded" data-focused="1">
                {children.map((ch) => (
                  <MiniPanel key={ch.id} sub={ch} density="expanded" />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <ContinuityNote>{domain.continuity}</ContinuityNote>
          {children.length > 0 && (
            <div className="sub-grid" data-focused="0">
              {/* Раньше density='compact' — но при scatter рост sub-grid
                  через grid-auto-rows: 1fr раздувал ячейки, и compact-карточки
                  (только name + session-chip) выглядели пустыми. Используем
                  expanded — добавляются continuity и чип пути, заполняя ячейки
                  полезным контентом. Если ячейка маленькая, container queries
                  всё равно подрежут что нужно. */}
              {children.map((ch) => (
                <MiniPanel key={ch.id} sub={ch} density="expanded" />
              ))}
            </div>
          )}
          <div className="panel-body panel-body--tight">
            <SessionButtons shared={domain.sessionShared ?? null} />
          </div>
          <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
        </>
      )}
    </div>
  );
}

type Density = 'compact' | 'expanded';

/**
 * MiniPanel принимает плоский Domain и рендерит подмножество его полей —
 * раньше принимал SubDomain (производный тип старой 2-уровневой backend-модели).
 */
function MiniPanel({ sub, density }: { sub: Domain; density: Density }) {
  const session = sub.sessions?.[0] ?? null;
  return (
    <div className={`mini mini--${density}`} onClick={(e) => e.stopPropagation()}>
      <div className="mini-head">
        <div className="mini-name">{sub.name}</div>
        {session && (
          <span className="mini-session">
            <Icon name="terminal-window" size={9} color="var(--accent)" />
            {session}
          </span>
        )}
      </div>
      {density === 'expanded' && (
        <>
          <div className="mini-continuity">{sub.continuity}</div>
          <div className="mini-meta">
            {sub.paths[0] && <span className="mini-path">{sub.paths[0].label}</span>}
          </div>
        </>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Sparkles, Check, Edit3, Info } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useUiStore } from '@/stores/uiStore';

export function AIBadge({
  confidence,
  explanation,
  dataUsed,
  clusterId = 'CL-01',
  onAccept,
  onOverride,
  status = 'pending',
}: {
  confidence: number;
  explanation: string;
  dataUsed: string[];
  clusterId?: string;
  onAccept?: () => void;
  onOverride?: () => void;
  status?: 'pending' | 'accepted' | 'overridden' | 'dismissed';
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const aiEnabled = useUiStore((s) => s.aiEnabledByCluster[clusterId] ?? true);
  const setAiEnabled = useUiStore((s) => s.setAiEnabledForCluster);

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-pill border border-accent/50 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-accent/25 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
          <span>AI • {Math.round(confidence * 100)}% conf</span>
          <Info className="h-3 w-3 text-ink-muted" aria-hidden="true" />
        </button>

        {status === 'pending' && onAccept && (
          <Button size="sm" variant="outline" onClick={onAccept} icon={<Check className="h-3.5 w-3.5" />}>
            Accept
          </Button>
        )}
        {status === 'pending' && onOverride && (
          <Button size="sm" variant="ghost" onClick={onOverride} icon={<Edit3 className="h-3.5 w-3.5" />}>
            Override
          </Button>
        )}
        {status === 'accepted' && (
          <span className="inline-flex items-center gap-1 rounded-pill border border-success/35 bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-foreground">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Accepted
          </span>
        )}
      </div>

      <Modal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title="AI Suggestion Transparency"
        subtitle="Human review is required before applying money, wage, or quality decisions."
        size="sm"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAiEnabled(clusterId, !aiEnabled)}
            >
              {aiEnabled ? 'Turn off AI for this cluster' : 'Enable AI for this cluster'}
            </Button>
            <Button size="sm" onClick={() => setInfoOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <div>
            <span className="font-semibold text-ink">Confidence Score:</span>{' '}
            <span className="tabular-nums font-bold text-primary">
              {Math.round(confidence * 100)}%
            </span>
          </div>
          <div>
            <span className="font-semibold text-ink">Why this was suggested:</span>
            <p className="mt-1 text-ink-muted">{explanation}</p>
          </div>
          <div>
            <span className="font-semibold text-ink">Data used:</span>
            <ul className="mt-1 list-disc pl-5 text-xs text-ink-muted space-y-0.5">
              {dataUsed.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      </Modal>
    </>
  );
}

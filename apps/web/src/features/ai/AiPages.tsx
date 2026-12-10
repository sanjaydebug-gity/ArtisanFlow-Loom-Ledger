import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, RotateCcw, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AiInsight } from '@/api/types';
import {
  AIBadge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  PageHeader,
  SkeletonCardGrid,
  StatusChip,
  statusToTone,
  toastError,
  toastSuccess,
} from '@/design-system';

export function AiCenterPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q')?.trim() || '';
  const [chatPrompt, setChatPrompt] = useState(initialQ || 'How much did I earn this week?');
  const [sendingChat, setSendingChat] = useState(false);
  const autoSentRef = useRef(false);
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me about your earnings, order status, material shortages, or artisan government schemes in English, Hindi, or Tamil.',
    },
  ]);

  const insightsQuery = useQuery({
    queryKey: ['ai-forecast'],
    queryFn: () => apiRequest<AiInsight[]>('/ai/forecast/demand'),
  });

  const feedbackAi = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'pending' | 'accepted' | 'overridden' }) =>
      apiRequest(`/ai/anomalies/${id}/feedback`, { method: 'PATCH', body: { status } }),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['ai-forecast'] });
      const prev = queryClient.getQueryData<AiInsight[]>(['ai-forecast']);
      if (prev) {
        queryClient.setQueryData(
          ['ai-forecast'],
          prev.map((item) => (item.id === id ? { ...item, status } : item)),
        );
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['ai-forecast'], ctx.prev);
      toastError(err instanceof Error ? err.message : 'Failed to save feedback');
    },
    onSuccess: (_res, vars) => {
      toastSuccess(
        vars.status === 'accepted'
          ? 'Recommendation accepted'
          : vars.status === 'overridden'
            ? 'Recommendation overridden'
            : 'Recommendation restored to pending',
      );
      void queryClient.invalidateQueries({ queryKey: ['ai-forecast'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const submitPromptText = async (prompt: string) => {
    if (!prompt.trim() || sendingChat) return;
    setChatHistory((h) => [...h, { role: 'user', text: prompt }]);
    setSendingChat(true);
    try {
      const res = await apiRequest<{ reply: string }>('/ai/assistant/chat', {
        method: 'POST',
        body: { prompt },
      });
      setChatHistory((h) => [...h, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      toastError(err instanceof Error ? err.message : 'AI assistant unavailable');
    } finally {
      setSendingChat(false);
    }
  };

  useEffect(() => {
    if (initialQ && !autoSentRef.current) {
      autoSentRef.current = true;
      setChatPrompt('');
      void submitPromptText(initialQ);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQ]);

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = chatPrompt;
    if (!prompt.trim()) return;
    setChatPrompt('');
    await submitPromptText(prompt);
  };

  const demandForecastData = [
    { week: 'W50', actual: 260, forecast: 270, low: 245, high: 295 },
    { week: 'W51', forecast: 315, low: 285, high: 345 },
    { week: 'W52', forecast: 360, low: 325, high: 398 },
    { week: 'W01', forecast: 410, low: 365, high: 455 },
    { week: 'W02', forecast: 340, low: 300, high: 382 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Operations & Multilingual Assistant"
        subtitle="Confidence-scored forecasts, anomaly detection, pricing & scheme matching. Every decision requires human approval."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'AI Assistant' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader
            title="12-Week Demand Forecast (With Confidence Band)"
            icon={<Sparkles className="h-5 w-5 text-accent" />}
            action={
              <AIBadge
                confidence={0.89}
                explanation="Seasonal festival demand model trained on 36 months of handloom, terracotta, and woodcraft orders."
                dataUsed={['Order history', 'CRM quote velocity', 'Festival calendar']}
              />
            }
          />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={demandForecastData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DED0" />
                <XAxis dataKey="week" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="high" name="Upper Band" stroke="#E0A526" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="forecast" name="Predicted Units" stroke="#2E3A8C" strokeWidth={2.5} />
                <Line type="monotone" dataKey="low" name="Lower Band" stroke="#B5532E" strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader title="Multilingual Assistant Chat" icon={<Bot className="h-5 w-5 text-primary" />} />
            <div className="h-56 overflow-y-auto space-y-2.5 pr-1">
              {chatHistory.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-card p-2.5 text-xs ${
                    m.role === 'user'
                      ? 'ml-6 bg-primary text-primary-foreground'
                      : 'mr-4 bg-surface-alt text-ink'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={sendChat} className="mt-3 flex gap-2">
            <Input
              aria-label="Ask AI assistant"
              value={chatPrompt}
              onChange={(e) => setChatPrompt(e.target.value)}
              placeholder="Ask in English, Hindi, Tamil..."
              className="flex-1"
            />
            <Button
              type="submit"
              loading={sendingChat}
              icon={<Send className="h-4 w-4" />}
              aria-label="Send message"
            />
          </form>
        </Card>
      </div>

      {insightsQuery.isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : insightsQuery.isError ? (
        <ErrorState onRetry={() => void insightsQuery.refetch()} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(insightsQuery.data ?? []).map((ins) => (
            <Card key={ins.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-secondary">
                    {ins.type}
                  </span>
                  <h2 className="font-display text-base font-bold text-ink">{ins.title}</h2>
                </div>
                <StatusChip tone={statusToTone(ins.status)} label={ins.status} />
              </div>
              <p className="text-sm text-ink-muted">{ins.summary}</p>
              <div className="rounded-input bg-surface-alt p-2.5 text-xs text-ink">
                <strong>Recommended Action:</strong> {ins.recommendedAction}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <AIBadge
                  confidence={ins.confidence}
                  explanation={ins.explanation}
                  dataUsed={ins.dataUsed}
                  clusterId={ins.clusterId}
                  status={ins.status}
                  onAccept={() => feedbackAi.mutate({ id: ins.id, status: 'accepted' })}
                  onOverride={() => feedbackAi.mutate({ id: ins.id, status: 'overridden' })}
                />
                {ins.status !== 'pending' && (
                  <div className="flex items-center gap-2">
                    {ins.status === 'accepted' && (
                      <Link
                        to={ins.type === 'shortage' ? '/app/procurement/orders' : '/app/production/board'}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Go to action →
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => feedbackAi.mutate({ id: ins.id, status: 'pending' })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
                    >
                      <RotateCcw className="h-3 w-3" /> Undo
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

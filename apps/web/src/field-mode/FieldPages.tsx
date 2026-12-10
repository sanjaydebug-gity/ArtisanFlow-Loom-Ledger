import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CheckCircle2,
  ClipboardPlus,
  IndianRupee,
  MapPin,
  Mic,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { apiRequest } from '@/api/client';
import type { AdvanceRecord, AttendanceRecord, WorkLog, WorkOrder } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { listOfflineQueue, type OfflineQueueItem } from '@/offline/db';
import { compressImageForField } from '@/offline/imageCompress';
import { resolveOfflineConflict, syncOfflineQueueNow } from '@/offline/syncEngine';
import {
  AIBadge,
  Button,
  Card,
  CurrencyDisplay,
  DateDisplay,
  Input,
  Modal,
  Select,
  StatusChip,
  Textarea,
  statusToTone,
  toastInfo,
  toastSuccess,
} from '@/design-system';

function speakPrompt(text: string) {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors
    }
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate?.(40);
  }
}

export function FieldHomePage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const memberId = user?.memberId ?? 'ART-001';
  const { pendingCount, conflicts } = useOfflineStore();

  const earningsQuery = useQuery({
    queryKey: ['member-earnings', memberId],
    queryFn: () =>
      apiRequest<{ totalEarned: number; pendingAmount: number }>(`/members/${memberId}/earnings`),
  });
  const wosQuery = useQuery({
    queryKey: ['field-wos', user?.clusterIds[0]],
    queryFn: () => apiRequest<WorkOrder[]>(`/work-orders?clusterId=${user?.clusterIds[0] ?? 'CL-01'}`),
  });

  const todayWo = wosQuery.data?.[0];

  return (
    <div className="space-y-4">
      {/* Greeting + Voice Prompt */}
      <Card className="bg-primary text-primary-foreground border-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">
              {t('field.greeting', { name: user?.name?.split(' ')[0] ?? 'Meenakshi' })}
            </h1>
            <p className="mt-1 text-sm opacity-90">
              {t('field.todayTask')}: {todayWo?.productName ?? 'Kanchipuram Korvai Pure Silk Saree'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              speakPrompt(
                `Namaste ${user?.name ?? 'Artisan'}. Today's work is ${todayWo?.productName ?? 'Silk Saree weaving'}.`,
              )
            }
            aria-label="Read aloud today's task"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <Volume2 className="h-6 w-6" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-card bg-white/10 p-3">
          <div>
            <div className="text-xs opacity-80">{t('field.myEarnings')}</div>
            <div className="font-display text-xl font-bold tabular-nums">
              <CurrencyDisplay amount={earningsQuery.data?.totalEarned ?? 3850} />
            </div>
          </div>
          <div>
            <div className="text-xs opacity-80">{t('field.pendingPay')}</div>
            <div className="font-display text-xl font-bold tabular-nums">
              <CurrencyDisplay amount={earningsQuery.data?.pendingAmount ?? 700} />
            </div>
          </div>
        </div>
      </Card>

      {/* Pending Offline Sync / Conflict Banner */}
      {(pendingCount > 0 || conflicts.length > 0) && (
        <Link to="/field/sync" className="block">
          <Card className="border-warning bg-warning-soft/70">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-warning-foreground">
                <RefreshCw className="h-5 w-5" />
                <span className="text-sm font-bold">
                  {pendingCount} item(s) waiting to sync
                  {conflicts.length > 0 ? ` • ${conflicts.length} conflict` : ''}
                </span>
              </div>
              <span className="text-xs font-bold underline">Review →</span>
            </div>
          </Card>
        </Link>
      )}

      {/* Primary Huge 64px Actions */}
      <div className="grid grid-cols-1 gap-3">
        <Link to="/field/check-in">
          <Button size="field" variant="primary" className="w-full justify-start" icon={<Camera className="h-6 w-6" />}>
            {t('field.checkIn')} / {t('field.checkOut')}
          </Button>
        </Link>
        <Link to="/field/work-log">
          <Button size="field" variant="secondary" className="w-full justify-start" icon={<ClipboardPlus className="h-6 w-6" />}>
            {t('field.logWork')} (10 sec)
          </Button>
        </Link>
        <Link to="/field/voice">
          <Button size="field" variant="accent" className="w-full justify-start" icon={<Mic className="h-6 w-6" />}>
            {t('field.voiceLog')}
          </Button>
        </Link>
      </div>

      {/* Quick secondary grid */}
      <div className="grid grid-cols-2 gap-3">
        <Link to="/field/qr-scan">
          <Card interactive className="text-center hover:bg-surface-alt min-h-[96px] flex flex-col items-center justify-center gap-1.5">
            <QrCode className="h-6 w-6 text-primary" />
            <span className="text-sm font-semibold text-ink">Scan Gate QR</span>
          </Card>
        </Link>
        <Link to="/field/earnings">
          <Card interactive className="text-center hover:bg-surface-alt min-h-[96px] flex flex-col items-center justify-center gap-1.5">
            <IndianRupee className="h-6 w-6 text-success" />
            <span className="text-sm font-semibold text-ink">Passbook &amp; Advances</span>
          </Card>
        </Link>
        <Link to="/field/leave">
          <Card interactive className="text-center hover:bg-surface-alt min-h-[96px] flex flex-col items-center justify-center gap-1.5">
            <MapPin className="h-6 w-6 text-secondary" />
            <span className="text-sm font-semibold text-ink">{t('field.leave')}</span>
          </Card>
        </Link>
        <Link to="/field/sync">
          <Card interactive className="text-center hover:bg-surface-alt min-h-[96px] flex flex-col items-center justify-center gap-1.5">
            <WifiOff className="h-6 w-6 text-ink-muted" />
            <span className="text-sm font-semibold text-ink">Offline &amp; Sync</span>
          </Card>
        </Link>
      </div>
    </div>
  );
}

export function FieldCheckInPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<'geo_selfie' | 'qr_gate'>('geo_selfie');
  const [withinFence] = useState(true);
  const [photoSummary, setPhotoSummary] = useState<string>('');
  const [doneRec, setDoneRec] = useState<(AttendanceRecord & { _queuedOffline?: boolean }) | null>(null);

  const checkInMutation = useMutation({
    mutationFn: () =>
      apiRequest<AttendanceRecord & { _queuedOffline?: boolean }>('/attendance/check-in', {
        method: 'POST',
        offlineEntityType: 'attendance',
        body: {
          memberId: user?.memberId ?? 'ART-001',
          memberName: user?.name ?? 'Meenakshi Sundaram',
          clusterId: user?.clusterIds[0] ?? 'CL-01',
          workshopId: 'WS-01',
          method,
          withinGeoFence: withinFence,
        },
      }),
    onSuccess: (rec) => {
      setDoneRec(rec);
      speakPrompt('Check-in recorded');
      if (rec._queuedOffline) {
        toastInfo('Saved offline on device', 'Will sync automatically when back online.');
      } else {
        toastSuccess('Checked in!', 'Attendance recorded for Pillaiyarpalayam Shed.');
      }
      void queryClient.invalidateQueries({ queryKey: ['attendance-live'] });
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">Workshop Check-In</h1>

      <Card className="space-y-4">
        <div className="flex items-center justify-between rounded-card bg-success-soft p-3 text-sm text-success-foreground">
          <span className="flex items-center gap-2 font-semibold">
            <MapPin className="h-4 w-4" />
            Inside Workshop Geo-Fence (45m / 250m)
          </span>
          <StatusChip tone="success" label="GPS Ready" />
        </div>

        <Select
          label="Check-in Method"
          value={method}
          onChange={(e) => setMethod(e.target.value as 'geo_selfie' | 'qr_gate')}
        >
          <option value="geo_selfie">Geo-tagged Selfie</option>
          <option value="qr_gate">Workshop Gate QR</option>
        </Select>

        <div className="rounded-card border border-dashed border-border p-4 text-center">
          <Camera className="mx-auto h-8 w-8 text-primary mb-1" />
          <label className="block text-sm font-medium text-ink cursor-pointer">
            Take or Attach Selfie (Auto-compressed &lt; 300 KB)
            <input
              type="file"
              accept="image/*"
              capture="user"
              className="mt-2 block w-full text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const res = await compressImageForField(file);
                setPhotoSummary(`Compressed ${Math.round(res.sizeBytes / 1024)} KB`);
              }}
            />
          </label>
          {photoSummary && <p className="mt-1 text-xs font-semibold text-success">{photoSummary}</p>}
        </div>

        <Button
          size="field"
          className="w-full"
          onClick={() => checkInMutation.mutate()}
          loading={checkInMutation.isPending}
          icon={<CheckCircle2 className="h-6 w-6" />}
        >
          Confirm Check In
        </Button>

        {doneRec && (
          <div className="rounded-card border border-success/40 bg-success-soft p-3 text-sm text-success-foreground">
            {doneRec._queuedOffline
              ? 'Stored offline in device queue — will sync when online.'
              : `Checked in at ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`}
          </div>
        )}
      </Card>
    </div>
  );
}

export function FieldQrScanPage() {
  const [token, setToken] = useState('AF-GATE-WS01');
  const [checkedIn, setCheckedIn] = useState(false);

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">Gate QR Scanner</h1>
      <Card className="space-y-4 text-center">
        <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-card border-4 border-dashed border-primary bg-surface-alt">
          <QrCode className="h-20 w-20 text-primary" />
        </div>
        <Input
          label="Gate QR Token (Camera / Manual Fallback)"
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        <Button
          size="field"
          className="w-full"
          onClick={async () => {
            await apiRequest('/attendance/check-in', {
              method: 'POST',
              offlineEntityType: 'attendance',
              body: {
                memberId: 'ART-001',
                memberName: 'Meenakshi Sundaram',
                clusterId: 'CL-01',
                workshopId: 'WS-01',
                method: 'qr_gate',
                qrToken: token,
              },
            });
            setCheckedIn(true);
            toastSuccess('Gate QR verified & checked in!');
          }}
        >
          Scan &amp; Check In
        </Button>
        {checkedIn && <StatusChip tone="success" label="Gate Check-In Saved" />}
      </Card>
    </div>
  );
}

export function FieldWorkLogPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [qty, setQty] = useState(2);
  const [grade, setGrade] = useState<'A' | 'B' | 'C'>('A');
  const [workOrderId, setWorkOrderId] = useState('WO-0001');
  const [savedNotice, setSavedNotice] = useState('');

  const wosQuery = useQuery({
    queryKey: ['field-wos', user?.clusterIds[0]],
    queryFn: () => apiRequest<WorkOrder[]>(`/work-orders?clusterId=${user?.clusterIds[0] ?? 'CL-01'}`),
  });

  const selectedWo = (wosQuery.data ?? []).find((w) => w.id === workOrderId) ?? wosQuery.data?.[0];
  const pieceRate = selectedWo?.pieceRatePerUnit ?? 450;

  const logMutation = useMutation({
    mutationFn: () =>
      apiRequest<WorkLog & { _queuedOffline?: boolean }>('/work-logs', {
        method: 'POST',
        offlineEntityType: 'work_log',
        body: {
          memberId: user?.memberId ?? 'ART-001',
          memberName: user?.name ?? 'Meenakshi Sundaram',
          clusterId: user?.clusterIds[0] ?? 'CL-01',
          workOrderId: selectedWo?.id ?? 'WO-0001',
          woNumber: selectedWo?.woNumber ?? 'WO-26-0001',
          productName: selectedWo?.productName ?? 'Kanchipuram Korvai Pure Silk Saree',
          stage: selectedWo?.currentStage ?? 'Weaving',
          quantity: qty,
          unit: 'piece',
          pieceRate,
          qualityGrade: grade,
        },
      }),
    onSuccess: (res) => {
      speakPrompt(`Saved ${qty} pieces.`);
      setSavedNotice(
        res._queuedOffline
          ? 'Saved offline on this device. Will sync when online.'
          : `Logged ${qty} pcs • Expected ₹${qty * pieceRate}`,
      );
      toastSuccess('Work log saved!');
      void queryClient.invalidateQueries({ queryKey: ['work-logs'] });
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">Quick Work Log</h1>

      <Card className="space-y-5">
        <Select
          label="Work Order"
          value={workOrderId}
          onChange={(e) => setWorkOrderId(e.target.value)}
        >
          {(wosQuery.data ?? []).slice(0, 10).map((wo) => (
            <option key={wo.id} value={wo.id}>
              {wo.woNumber} — {wo.productName} ({wo.currentStage})
            </option>
          ))}
        </Select>

        <div>
          <span className="block text-sm font-medium text-ink mb-2">Quantity Completed</span>
          <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-alt p-2">
            <Button
              size="field"
              variant="outline"
              aria-label="Decrease quantity"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              <Minus className="h-6 w-6" />
            </Button>
            <div className="text-center">
              <div className="font-display text-4xl font-bold tabular-nums text-ink">{qty}</div>
              <div className="text-xs text-ink-muted">pieces</div>
            </div>
            <Button
              size="field"
              variant="outline"
              aria-label="Increase quantity"
              onClick={() => setQty((q) => q + 1)}
            >
              <Plus className="h-6 w-6" />
            </Button>
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-ink mb-2">Self-Check Grade</span>
          <div className="grid grid-cols-3 gap-2">
            {(['A', 'B', 'C'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                className={`min-h-[52px] rounded-card border font-display text-lg font-bold ${
                  grade === g
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-surface text-ink'
                }`}
              >
                Grade {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-card bg-success-soft p-3 text-sm">
          <span className="font-medium text-success-foreground">Estimated Piece Earnings</span>
          <span className="font-display text-xl font-bold text-success-foreground tabular-nums">
            <CurrencyDisplay amount={qty * pieceRate} />
          </span>
        </div>

        <Button
          size="field"
          variant="primary"
          className="w-full"
          onClick={() => logMutation.mutate()}
          loading={logMutation.isPending}
          icon={<CheckCircle2 className="h-6 w-6" />}
        >
          Save Work Log
        </Button>

        {savedNotice && (
          <div role="status" className="rounded-card bg-primary/10 p-3 text-sm font-semibold text-primary">
            {savedNotice}
          </div>
        )}
      </Card>
    </div>
  );
}

export function FieldVoiceLogPage() {
  const [transcript, setTranscript] = useState('Aaj 3 Korvai silk saree weaving complete kiya');
  const [parsed, setParsed] = useState<{
    quantity: number;
    unit: string;
    stage: string;
    productName: string;
  } | null>(null);
  const [confidence, setConfidence] = useState(0);

  const handleParse = async () => {
    const res = await apiRequest<{
      parsed: { quantity: number; unit: string; stage: string; productName: string };
      confidence: number;
    }>('/ai/voice/parse', {
      method: 'POST',
      body: { transcript },
    });
    setParsed(res.parsed);
    setConfidence(res.confidence);
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">Speak to Log Work</h1>
      <Card className="space-y-4">
        <Textarea
          label="Voice Transcript (Hindi / Tamil / English)"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
        />
        <Button size="field" variant="accent" className="w-full" icon={<Mic className="h-6 w-6" />} onClick={handleParse}>
          Parse Voice Entry
        </Button>

        {parsed && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-border pt-4">
            <div className="rounded-card bg-surface-alt p-3 text-sm">
              <div className="text-xs font-semibold text-ink-muted mb-1">Spoken Transcript</div>
              <p className="text-ink">&ldquo;{transcript}&rdquo;</p>
            </div>
            <div className="rounded-card border border-primary/30 bg-primary/5 p-3 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-primary">Parsed Fields</span>
                <AIBadge
                  confidence={confidence}
                  explanation="Parsed quantity, craft stage, and product from voice transcript."
                  dataUsed={['Multilingual speech transcript', 'Cluster craft lexicon']}
                />
              </div>
              <div><strong>Quantity:</strong> {parsed.quantity} {parsed.unit}</div>
              <div><strong>Stage:</strong> {parsed.stage}</div>
              <div><strong>Product:</strong> {parsed.productName}</div>
            </div>

            <Button
              size="lg"
              className="sm:col-span-2 w-full"
              onClick={async () => {
                await apiRequest('/work-logs', {
                  method: 'POST',
                  offlineEntityType: 'work_log',
                  body: {
                    memberId: 'ART-001',
                    memberName: 'Meenakshi Sundaram',
                    clusterId: 'CL-01',
                    workOrderId: 'WO-0001',
                    woNumber: 'WO-26-0001',
                    productName: parsed.productName,
                    stage: parsed.stage,
                    quantity: parsed.quantity,
                    unit: parsed.unit,
                    pieceRate: 450,
                  },
                });
                toastSuccess('Confirmed and saved voice work log!');
              }}
            >
              Confirm &amp; Save Parsed Log
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export function FieldEarningsPage() {
  const user = useAuthStore((s) => s.user);
  const memberId = user?.memberId ?? 'ART-001';
  const { data } = useQuery({
    queryKey: ['member-earnings', memberId],
    queryFn: () =>
      apiRequest<{
        totalEarned: number;
        pendingAmount: number;
        logs: WorkLog[];
        advances: AdvanceRecord[];
      }>(`/members/${memberId}/earnings`),
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">My Earnings &amp; Advances</h1>
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <div className="text-xs text-ink-muted">Approved Earnings</div>
          <div className="font-display text-2xl font-bold text-success">
            <CurrencyDisplay amount={data?.totalEarned ?? 0} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-ink-muted">Pending Approval</div>
          <div className="font-display text-2xl font-bold text-warning">
            <CurrencyDisplay amount={data?.pendingAmount ?? 0} />
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="font-display text-lg font-bold text-ink mb-3">Recent Work Logs</h2>
        <div className="space-y-2.5">
          {(data?.logs ?? []).slice(0, 8).map((l) => (
            <div key={l.id} className="flex items-center justify-between border-b border-border/60 pb-2 text-sm">
              <div>
                <div className="font-semibold text-ink">{l.productName}</div>
                <div className="text-xs text-ink-muted">
                  {l.quantity} {l.unit} × ₹{l.pieceRate} • <DateDisplay value={l.loggedAt} />
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold tabular-nums text-ink">
                  <CurrencyDisplay amount={l.amount} />
                </div>
                <StatusChip tone={statusToTone(l.approvalStatus)} label={l.approvalStatus} />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function FieldLeaveAndGrievancePage({ mode }: { mode: 'leave' | 'grievance' }) {
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">
        {mode === 'leave' ? 'Apply for Leave' : 'Feedback / Grievance'}
      </h1>
      <Card className="space-y-4">
        {mode === 'leave' ? (
          <>
            <Select label="Leave Type">
              <option value="festival">Festival / Village Fair</option>
              <option value="sick">Medical / Sick</option>
              <option value="agricultural">Agricultural Season</option>
              <option value="family">Family Function</option>
            </Select>
            <Input label="Date" type="date" defaultValue="2026-12-14" />
          </>
        ) : (
          <Select label="Category">
            <option value="wage">Piece-rate / Wage Query</option>
            <option value="material">Raw Material Quality Issue</option>
            <option value="safety">Workshop Safety / Lighting</option>
          </Select>
        )}
        <Textarea
          label="Details"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Write or dictate details..."
        />
        <Button
          size="field"
          className="w-full"
          icon={<Send className="h-5 w-5" />}
          onClick={() => {
            setSubmitted(true);
            toastSuccess(mode === 'leave' ? 'Leave request sent' : 'Feedback logged confidentially');
          }}
        >
          Submit
        </Button>
        {submitted && <StatusChip tone="success" label="Received by Cluster Coordinator" />}
      </Card>
    </div>
  );
}

export function FieldSyncCenterPage() {
  const { isOnline, isSyncing, pendingCount, conflicts, setOnline, simulateApiFailure, setSimulateApiFailure } =
    useOfflineStore();
  const [items, setItems] = useState<OfflineQueueItem[]>([]);
  const [activeConflictId, setActiveConflictId] = useState<string | null>(null);

  const reload = async () => {
    setItems(await listOfflineQueue());
  };

  useEffect(() => {
    void reload();
  }, [pendingCount]);

  const activeConflict = conflicts.find((c) => c.queueItemId === activeConflictId) ?? conflicts[0];

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold text-ink">Offline Queue &amp; Sync</h1>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusChip tone={isOnline ? 'success' : 'warning'} label={isOnline ? 'Device Online' : 'Device Offline'} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setOnline(!isOnline)}>
              {isOnline ? 'Simulate Offline' : 'Go Back Online'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSimulateApiFailure(!simulateApiFailure)}
            >
              {simulateApiFailure ? 'Disable Error Test' : 'Simulate Server Error'}
            </Button>
          </div>
        </div>

        <Button
          size="lg"
          className="w-full"
          loading={isSyncing}
          disabled={!isOnline || pendingCount === 0}
          onClick={async () => {
            const res = await syncOfflineQueueNow();
            await reload();
            toastSuccess(`Sync complete: ${res.synced} synced, ${res.conflicts} conflicts`);
          }}
          icon={<RefreshCw className="h-5 w-5" />}
        >
          Sync {pendingCount} Queued Item(s) Now
        </Button>
      </Card>

      {conflicts.length > 0 && (
        <Card className="border-warning">
          <h2 className="font-display text-base font-bold text-ink">
            {conflicts.length} Sync Conflict(s) Need Review
          </h2>
          <Button
            className="mt-3"
            size="sm"
            variant="accent"
            onClick={() => setActiveConflictId(conflicts[0].queueItemId)}
          >
            Resolve Conflict
          </Button>
        </Card>
      )}

      <Card>
        <h2 className="font-display text-base font-bold text-ink mb-2">Queued Device Records</h2>
        {items.length === 0 ? (
          <p className="text-sm text-ink-muted">All field records are synced with the cluster server.</p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-input bg-surface-alt p-2.5 text-xs">
                <div>
                  <div className="font-semibold text-ink uppercase">{item.entityType}</div>
                  <div className="text-ink-muted">{item.endpoint}</div>
                </div>
                <StatusChip tone={statusToTone(item.status)} label={item.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(activeConflict)}
        onClose={() => setActiveConflictId(null)}
        title="Resolve Sync Conflict"
        subtitle="Another version exists on the server. Choose which record to keep."
      >
        {activeConflict && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-card bg-surface-alt p-3">
                <div className="font-bold text-primary mb-1">Your Device</div>
                <pre className="text-xs overflow-auto">{JSON.stringify(activeConflict.localPayload, null, 2)}</pre>
              </div>
              <div className="rounded-card bg-surface-alt p-3">
                <div className="font-bold text-secondary mb-1">Server Version</div>
                <pre className="text-xs overflow-auto">{JSON.stringify(activeConflict.serverPayload, null, 2)}</pre>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => void resolveOfflineConflict(activeConflict.queueItemId, 'keep_server')}>
                Keep Server Version
              </Button>
              <Button variant="outline" onClick={() => void resolveOfflineConflict(activeConflict.queueItemId, 'keep_mine')}>
                Keep Mine
              </Button>
              <Button variant="primary" onClick={() => void resolveOfflineConflict(activeConflict.queueItemId, 'keep_both')}>
                Keep Both (Safe)
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

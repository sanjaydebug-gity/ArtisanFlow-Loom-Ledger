import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, FileCheck2 } from 'lucide-react';
import { apiRequest } from '@/api/client';
import { Button, Card, Input, Select, StatusChip, toastSuccess } from '@/design-system';

export function ClusterRegisterWizardPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [clusterName, setClusterName] = useState('');
  const [craft, setCraft] = useState('handloom');
  const [state, setState] = useState('Tamil Nadu');
  const [membersCount, setMembersCount] = useState('45');
  const [upiId, setUpiId] = useState('');
  const [agreed, setAgreed] = useState(false);

  const handleSubmit = async () => {
    const res = await apiRequest<{ id: string }>('/cluster-registrations', {
      method: 'POST',
      body: { clusterName, craft, state, membersCount: Number(membersCount), upiId },
    });
    toastSuccess('Cluster registration submitted', `Reference: ${res.id}`);
    navigate(`/register-cluster/status?ref=${res.id}`);
  };

  return (
    <div className="min-h-screen bg-loom-weave py-10 px-4">
      <div className="mx-auto max-w-2xl">
        <Card padding="lg">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">
                Register Artisan Cluster / SHG
              </h1>
              <p className="text-sm text-ink-muted">Step {step} of 4</p>
            </div>
            <Link to="/login" className="text-xs font-medium text-primary hover:underline">
              Back to login
            </Link>
          </div>

          <div className="mb-6 h-2 w-full rounded-full bg-surface-alt overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-200"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <Input
                label="Cluster / Producer Company Name"
                value={clusterName}
                onChange={(e) => setClusterName(e.target.value)}
                placeholder="e.g. Pochampally Ikat Weaver Society"
                required
              />
              <Select label="Primary Craft" value={craft} onChange={(e) => setCraft(e.target.value)}>
                <option value="handloom">Handloom &amp; Natural Dyeing</option>
                <option value="pottery">Pottery &amp; Terracotta</option>
                <option value="woodcraft">Wood Carving &amp; Lacquerware</option>
              </Select>
              <Input label="State" value={state} onChange={(e) => setState(e.target.value)} />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <Input
                label="Active Artisan Members"
                type="number"
                value={membersCount}
                onChange={(e) => setMembersCount(e.target.value)}
              />
              <Input label="Cluster Bank / UPI Handle" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="society@sbi" />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-card border border-dashed border-border bg-surface-alt/50 p-5 text-center">
                <FileCheck2 className="mx-auto h-8 w-8 text-primary mb-2" />
                <p className="text-sm font-medium text-ink">
                  Registration Certificate / SHG Bye-Laws &amp; Bank Passbook
                </p>
                <input type="file" className="mt-3 text-xs" aria-label="Upload registration document" />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-card border border-border bg-surface-alt p-4 text-sm space-y-1">
                <div><strong>Cluster:</strong> {clusterName || 'Untitled Cluster'}</div>
                <div><strong>Craft:</strong> {craft} • {state}</div>
                <div><strong>Members:</strong> {membersCount}</div>
              </div>
              <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  I confirm fair piece-rate transparency, artisan consent compliance, and ArtisanFlow
                  cooperative terms.
                </span>
              </label>
            </div>
          )}

          <div className="mt-6 flex justify-between border-t border-border pt-4">
            <Button variant="outline" disabled={step === 1} onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
            {step < 4 ? (
              <Button onClick={() => setStep((s) => s + 1)}>Next</Button>
            ) : (
              <Button disabled={!agreed} onClick={handleSubmit}>
                Submit Registration
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ClusterRegistrationStatusPage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="w-full max-w-lg" padding="lg">
        <div className="flex items-center gap-3 mb-4">
          <CheckCircle2 className="h-7 w-7 text-success" />
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Application Status</h1>
            <p className="text-xs text-ink-muted">Reference: REG-2026-001</p>
          </div>
        </div>
        <div className="space-y-3 rounded-card border border-border bg-surface-alt p-4 text-sm">
          <div className="flex items-center justify-between">
            <span>Status</span>
            <StatusChip tone="warning" label="Under Review" />
          </div>
          <p className="text-xs text-ink-muted">
            Our onboarding team verifies cluster documents within 48 hours. You will receive an SMS
            and email once activated.
          </p>
        </div>
        <div className="mt-5 flex justify-end">
          <Link to="/login">
            <Button variant="primary">Return to Sign In</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

import { useState } from 'react';
import { Award, GraduationCap, MessageSquareHeart, Vote } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, StatusChip, toastSuccess } from '@/design-system';

export function TrainingAndCommunityPage() {
  const [lowBandwidth, setLowBandwidth] = useState(true);
  const [pollChoice, setPollChoice] = useState('');

  const courses = [
    { id: 'CRS-1', title: 'Natural Indigo Fermentation & pH Control', craft: 'Handloom', duration: '12 min', level: 'Intermediate → Master' },
    { id: 'CRS-2', title: 'Reducing Kiln Hairline Cracks in Terracotta', craft: 'Pottery', duration: '9 min', level: 'Novice → Intermediate' },
    { id: 'CRS-3', title: 'Export-Grade Non-Toxic Shellac Polishing', craft: 'Woodcraft', duration: '14 min', level: 'All Levels' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training, Skill Paths & Cluster Community"
        subtitle="Low-bandwidth training guides, skill bonus milestones, Ask-a-Senior queue, and festival polls."
        breadcrumbs={[{ label: 'Workspace', to: '/app/dashboard' }, { label: 'Training & Community' }]}
        primaryAction={
          <Button variant="outline" onClick={() => setLowBandwidth((v) => !v)}>
            {lowBandwidth ? 'Low-Bandwidth Picture Mode: ON' : 'Video Mode: ON'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {courses.map((c) => (
          <Card key={c.id} className="flex flex-col justify-between space-y-3">
            <div>
              <StatusChip tone="primary" label={c.craft} />
              <h2 className="mt-2 font-display text-base font-bold text-ink">{c.title}</h2>
              <p className="text-xs text-ink-muted mt-1">
                {c.duration} • {c.level}
              </p>
            </div>
            <Button
              size="sm"
              icon={<GraduationCap className="h-4 w-4" />}
              onClick={() => toastSuccess(`Completed quiz & earned +1 skill credit for ${c.title}`)}
            >
              {lowBandwidth ? 'Open Picture Guide' : 'Play Video'}
            </Button>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Cluster Poll: Pongal Workshop Holiday Dates" icon={<Vote className="h-5 w-5" />} />
          <div className="space-y-2 text-sm">
            {['14–16 Jan 2027 (3 days)', '14–17 Jan 2027 (4 days, make-up Saturday)'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 rounded-card bg-surface-alt p-3 cursor-pointer">
                <input
                  type="radio"
                  name="cluster-poll"
                  checked={pollChoice === opt}
                  onChange={() => setPollChoice(opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
            <Button
              size="sm"
              disabled={!pollChoice}
              onClick={() => toastSuccess('Vote recorded for cluster poll')}
            >
              Submit Vote
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Ask a Senior Master Artisan & Announcements" icon={<MessageSquareHeart className="h-5 w-5 text-secondary" />} />
          <div className="space-y-2.5 text-sm">
            <div className="rounded-card bg-surface-alt p-3">
              <div className="font-semibold text-ink">Q: Zari warp tension slipping in humid mornings?</div>
              <div className="text-xs text-ink-muted mt-1">
                <strong>Master Weaver Selvamani:</strong> Apply light rice-starch sizing and check bamboo reed spacing before 8 AM.
              </div>
            </div>
            <div className="rounded-card border border-success/35 bg-success-soft/40 p-3 flex items-center gap-2 text-xs text-success-foreground">
              <Award className="h-4 w-4 shrink-0" />
              <span>Bonus Milestone: Completing 20 Grade-A pieces unlocks +₹150/piece Master Bonus.</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

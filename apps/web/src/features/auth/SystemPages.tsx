import { Link } from 'react-router-dom';
import { AlertTriangle, Compass, ServerCrash, WifiOff, Wrench } from 'lucide-react';
import { Button, Card } from '@/design-system';

export function ForbiddenPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <Card className="max-w-md text-center" padding="lg">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-danger" />
        <h1 className="font-display text-2xl font-bold text-ink">403 — Access Restricted</h1>
        <p className="mt-2 text-sm text-ink-muted">
          You don&apos;t have permission to open this module. Contact your Cluster Coordinator or
          Super Admin.
        </p>
        <Link to="/app/dashboard" className="mt-5 inline-block">
          <Button>Back to Dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="max-w-md text-center" padding="lg">
        <Compass className="mx-auto mb-3 h-10 w-10 text-primary" />
        <h1 className="font-display text-2xl font-bold text-ink">404 — Page Not Found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The page you requested does not exist or moved.
        </p>
        <Link to="/app/dashboard" className="mt-5 inline-block">
          <Button>Go Home</Button>
        </Link>
      </Card>
    </div>
  );
}

export function ServerErrorPage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="max-w-md text-center" padding="lg">
        <ServerCrash className="mx-auto mb-3 h-10 w-10 text-danger" />
        <h1 className="font-display text-2xl font-bold text-ink">500 — Unexpected Error</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Any offline field entries remain safe on your device.
        </p>
        <Link to="/app/dashboard" className="mt-5 inline-block">
          <Button>Reload Workspace</Button>
        </Link>
      </Card>
    </div>
  );
}

export function OfflinePage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="max-w-md text-center" padding="lg">
        <WifiOff className="mx-auto mb-3 h-10 w-10 text-warning" />
        <h1 className="font-display text-2xl font-bold text-ink">You are Offline</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Field Mode continues working offline and will sync attendance and work logs automatically.
        </p>
        <Link to="/field" className="mt-5 inline-block">
          <Button>Open Field Mode</Button>
        </Link>
      </Card>
    </div>
  );
}

export function MaintenancePage() {
  return (
    <div className="min-h-screen bg-loom-weave flex items-center justify-center p-4">
      <Card className="max-w-md text-center" padding="lg">
        <Wrench className="mx-auto mb-3 h-10 w-10 text-secondary" />
        <h1 className="font-display text-2xl font-bold text-ink">Scheduled Maintenance</h1>
        <p className="mt-2 text-sm text-ink-muted">
          ArtisanFlow is upgrading cluster ledgers. We&apos;ll be back shortly.
        </p>
      </Card>
    </div>
  );
}

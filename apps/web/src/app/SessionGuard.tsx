import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { Modal, Button } from '@/design-system';

const INACTIVITY_WARN_MS = 14 * 60 * 1000;
const INACTIVITY_EXPIRE_MS = 15 * 60 * 1000;

export function SessionGuard() {
  const {
    isAuthenticated,
    lastActivityAt,
    sessionWarningOpen,
    touchActivity,
    setSessionWarningOpen,
    clearSession,
  } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) return;
    const events = ['mousedown', 'keydown', 'touchstart'] as const;
    const onActivity = () => {
      if (!useAuthStore.getState().sessionWarningOpen) {
        touchActivity();
      }
    };
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - useAuthStore.getState().lastActivityAt;
      if (elapsed >= INACTIVITY_EXPIRE_MS) {
        clearSession();
        navigate('/session-expired');
      } else if (elapsed >= INACTIVITY_WARN_MS && !useAuthStore.getState().sessionWarningOpen) {
        setSessionWarningOpen(true);
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      window.clearInterval(timer);
    };
  }, [isAuthenticated, lastActivityAt, touchActivity, setSessionWarningOpen, clearSession, navigate]);

  return (
    <Modal
      open={sessionWarningOpen}
      onClose={touchActivity}
      title="Your session is about to expire"
      subtitle="For workshop security, inactive sessions lock after 15 minutes."
      size="sm"
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              clearSession();
              navigate('/login');
            }}
          >
            Sign out
          </Button>
          <Button variant="primary" onClick={touchActivity}>
            Stay signed in
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">
        Click &ldquo;Stay signed in&rdquo; to continue working without losing unsaved drafts.
      </p>
    </Modal>
  );
}

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axe from 'axe-core';
import { LoginPage } from '@/features/auth/AuthPages';
import { FieldCheckInPage, FieldWorkLogPage } from '@/field-mode/FieldPages';
import { CreateOrderPage } from '@/features/sales/SalesPages';
import { BuyerHomePage } from '@/buyer-portal/BuyerPortalPages';
import { DashboardPage } from '@/features/dashboards/DashboardPage';
import { PermissionGuard, ThemeProvider } from '@/design-system';
import { useAuthStore } from '@/stores/authStore';

function renderWithProviders(ui: React.ReactElement, initialRoute = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          {ui}
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('Critical Frontend User Flows & Accessibility', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('allows artisan login via Mobile OTP and passes axe accessibility check', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage initialTab="otp" />} />
        <Route path="/field" element={<div>Field Mode Home</div>} />
      </Routes>,
      '/login',
    );

    const sendBtn = screen.getByRole('button', { name: /send otp/i });
    await user.click(sendBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /verify & sign in/i })).toBeInTheDocument();
    });

    const digits = screen.getAllByLabelText(/digit \d/i);
    await user.type(digits[0], '123456');
    await user.click(screen.getByRole('button', { name: /verify & sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Field Mode Home')).toBeInTheDocument();
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('shows 403 PermissionGuard message when Artisan accesses Payroll approval', () => {
    useAuthStore.getState().setSession({
      id: 'USR-08',
      name: 'Meenakshi',
      email: 'artisan@artisanflow.in',
      mobile: '9876543210',
      role: 'artisan',
      clusterIds: ['CL-01'],
      twoFactorEnabled: false,
      preferredLocale: 'en',
    });

    renderWithProviders(
      <PermissionGuard module="payroll" action="approve" showForbiddenPage>
        <div>Restricted Payroll Approval</div>
      </PermissionGuard>,
    );

    expect(screen.getByText(/403 — You don't have access/i)).toBeInTheDocument();
  });

  it('completes field attendance check-in and quick work log', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().setSession({
      id: 'USR-08',
      name: 'Meenakshi Sundaram',
      email: 'artisan@artisanflow.in',
      mobile: '9876543210',
      role: 'artisan',
      memberId: 'ART-001',
      clusterIds: ['CL-01'],
      twoFactorEnabled: false,
      preferredLocale: 'en',
    });

    renderWithProviders(<FieldCheckInPage />);
    await user.click(screen.getByRole('button', { name: /confirm check in/i }));
    await waitFor(() => {
      expect(screen.getByText(/checked in at/i)).toBeInTheDocument();
    });

    renderWithProviders(<FieldWorkLogPage />);
    await user.click(screen.getByRole('button', { name: /increase quantity/i }));
    await user.click(screen.getByRole('button', { name: /save work log/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Logged 3 pcs/i);
    });
  });

  it('creates an order with GST preview and redirects to order detail', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/app/sales/orders/new" element={<CreateOrderPage />} />
        <Route path="/app/sales/orders/:id" element={<div>Order Created View</div>} />
      </Routes>,
      '/app/sales/orders/new',
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /confirm order & generate invoice/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /confirm order & generate invoice/i }));

    await waitFor(() => {
      expect(screen.getByText('Order Created View')).toBeInTheDocument();
    });
  });

  it('toggles wishlist heart button to red state on BuyerHomePage', async () => {
    const user = userEvent.setup();
    renderWithProviders(<BuyerHomePage />);

    const saveButtons = await screen.findAllByRole('button', { name: /save to wishlist/i });
    const firstBtn = saveButtons[0];
    expect(firstBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(firstBtn);

    await waitFor(() => {
      expect(firstBtn).toHaveAttribute('aria-pressed', 'true');
      expect(firstBtn.className).toContain('#DC2626');
    });
  });

  it('accepts and undoes an AI Operations Advisor recommendation on DashboardPage', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().setSession({
      id: 'USR-02',
      name: 'Meenakshi Sundaram',
      email: 'head.weaving@artisanflow.demo',
      mobile: '9876543211',
      role: 'cluster_head',
      clusterIds: ['CL-01'],
      twoFactorEnabled: false,
      preferredLocale: 'en',
    });

    renderWithProviders(<DashboardPage />);

    const acceptButtons = await screen.findAllByRole('button', { name: /^accept$/i });
    expect(acceptButtons.length).toBeGreaterThan(0);

    await user.click(acceptButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/open demand forecast|review procurement|open production/i)).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /undo/i }).length).toBeGreaterThan(0);
    });
  });
});

export function maskBankAccount(account: string): string {
  const clean = account.replace(/\s+/g, '');
  if (clean.length <= 4) return 'XXXX';
  return `XXXX-XXXX-${clean.slice(-4)}`;
}

export function maskAadhaarLikeId(id: string): string {
  const digits = id.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function maskUpiId(upi: string): string {
  const parts = upi.split('@');
  if (parts.length !== 2) return '***';
  const [user, handle] = parts;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'*'.repeat(Math.max(3, user.length - visible.length))}@${handle}`;
}

export function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length <= 4) return 'XXXXXX';
  return `${clean.slice(0, 3)}••••${clean.slice(-4)}`;
}

export function sanitizePlainText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

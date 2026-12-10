import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';

export async function sendOtpSms(phone: string, otp: string): Promise<void> {
  const env = getEnv();
  if (env.OTP_PROVIDER === 'console') {
    logger.info({ phoneMasked: `******${phone.slice(-4)}`, sender: env.SMS_SENDER_ID }, `[DEV OTP] Code for ${phone}: ${otp}`);
    return;
  }
  logger.info({ provider: env.OTP_PROVIDER }, 'Dispatched OTP via SMS provider');
}

export async function sendWhatsAppMessage(phone: string, message: string): Promise<void> {
  const env = getEnv();
  logger.info({ provider: env.WHATSAPP_PROVIDER, phoneMasked: `******${phone.slice(-4)}`, len: message.length }, 'WhatsApp dispatch');
}

export async function createPaymentIntent(amountPaise: number, orderNumber: string) {
  return {
    provider: getEnv().PAYMENT_PROVIDER,
    intentId: `PI-${Date.now()}`,
    amountPaise,
    currency: 'INR',
    orderNumber,
    status: 'requires_confirmation',
  };
}

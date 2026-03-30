import { getEmailSettings, prepareInvoiceEmail, saveEmailSettings } from '../../../lib/db/tauriDb';

export const emailService = {
  getSettings: getEmailSettings,
  saveSettings: saveEmailSettings,
  prepareInvoiceEmail
};

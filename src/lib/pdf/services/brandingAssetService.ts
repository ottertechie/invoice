import { getDocumentSettings, updateDocumentSettings } from '../../db/tauriDb';
import { DocumentSettings } from '../../types/entities';

export const FIXED_LOGO_PATH = '/home/pj/Desktop/InvoiceManager/src-tauri/assets/logo/logo.png';

export async function loadDocumentSettings(): Promise<DocumentSettings> {
  return getDocumentSettings();
}

export async function saveDocumentSettings(input: {
  businessName: string;
  businessAddress1: string;
  businessAddress2: string;
  businessCity: string;
  businessState: string;
  businessZip: string;
  invoiceFooterNotes: string;
}): Promise<DocumentSettings> {
  return updateDocumentSettings(input);
}

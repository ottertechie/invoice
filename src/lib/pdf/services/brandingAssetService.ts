import { getDocumentSettings, importLogoAsset, updateDocumentSettings } from '../../db/tauriDb';
import { DocumentSettings } from '../../types/entities';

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
  logoAssetPath: string | null;
  invoiceFooterNotes: string;
}): Promise<DocumentSettings> {
  return updateDocumentSettings(input);
}

export async function uploadLogoAsset(file: File): Promise<string> {
  const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
  return importLogoAsset({ filename: file.name, bytes });
}

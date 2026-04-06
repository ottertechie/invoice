import { createSavedBillingItem, deleteSavedBillingItem, listSavedBillingItems, updateSavedBillingItem } from '../../../lib/db/tauriDb';
import { SavedBillingItem, TaxCategory } from '../../../lib/types/entities';

export function fetchSavedBillingItems(): Promise<SavedBillingItem[]> {
  return listSavedBillingItems();
}

export function addSavedBillingItem(input: { itemName: string; defaultPriceCents: number; taxCategory: TaxCategory }): Promise<SavedBillingItem> {
  return createSavedBillingItem(input);
}

export function editSavedBillingItem(input: { id: number; itemName: string; defaultPriceCents: number; taxCategory: TaxCategory }): Promise<SavedBillingItem> {
  return updateSavedBillingItem(input);
}

export function removeSavedBillingItem(itemId: number): Promise<boolean> {
  return deleteSavedBillingItem(itemId);
}

import { TaxCategory } from '../types/entities';

export const TAX_RATE_BPS: Record<TaxCategory, number> = {
  NON_TAXABLE: 0,
  RATE_100: 100,
  RATE_635: 635
};

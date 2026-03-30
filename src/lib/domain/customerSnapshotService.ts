import { Customer } from '../types/entities';

export interface BillingSnapshot {
  billingNameSnapshot: string;
  billingContactSnapshot: string | null;
  billingAddress1Snapshot: string;
  billingAddress2Snapshot: string | null;
  billingCitySnapshot: string;
  billingStateSnapshot: string;
  billingZipSnapshot: string;
  billingEmailSnapshot: string | null;
}

export function snapshotFromCustomer(customer: Customer): BillingSnapshot {
  return {
    billingNameSnapshot: customer.businessName,
    billingContactSnapshot: customer.contactName,
    billingAddress1Snapshot: customer.billingAddress1,
    billingAddress2Snapshot: customer.billingAddress2,
    billingCitySnapshot: customer.city,
    billingStateSnapshot: customer.state,
    billingZipSnapshot: customer.zip,
    billingEmailSnapshot: customer.email
  };
}

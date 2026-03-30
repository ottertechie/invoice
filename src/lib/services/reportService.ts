export interface AgingBucket {
  bucket: 'Current' | '1 to 30 days' | '31 to 60 days' | '61 to 90 days' | '91+ days';
  invoiceCount: number;
  balanceDueCents: number;
}

export interface MonthlyBillingSummary {
  invoiceCount: number;
  totalBilledCents: number;
  totalPaidCents: number;
  totalUnpaidCents: number;
  overdueCents: number;
  voidTotalCents: number;
}

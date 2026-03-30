import { SoftwareType } from '../types/entities';

export interface YearlySequence {
  invoiceYear: number;
  nextSequenceNumber: number;
}

const START_SEQUENCE = 100;

export function nextYearlySequence(current: YearlySequence | null, invoiceYear: number): YearlySequence {
  if (!current || current.invoiceYear !== invoiceYear) {
    return { invoiceYear, nextSequenceNumber: START_SEQUENCE + 1 };
  }

  return { invoiceYear, nextSequenceNumber: current.nextSequenceNumber + 1 };
}

export function invoiceNumberFor(year: number, softwareType: SoftwareType, sequenceNumber: number): string {
  const yy = String(year).slice(-2);
  const sequence = String(sequenceNumber).padStart(4, '0');
  return `NP-${yy}-${softwareType}-${sequence}`;
}

export function initialSequenceNumber(invoiceYear: number, current: YearlySequence | null): number {
  if (!current || current.invoiceYear !== invoiceYear) {
    return START_SEQUENCE;
  }

  return current.nextSequenceNumber;
}

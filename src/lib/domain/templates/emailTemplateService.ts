export const SUPPORTED_EMAIL_TEMPLATE_VARIABLES = [
  'invoice_number',
  'business_name',
  'customer_name',
  'invoice_date',
  'due_date',
  'balance_due',
  'software_type'
] as const;

export function defaultEmailSubjectTemplate(): string {
  return 'Invoice {{invoice_number}} from {{business_name}}';
}

export function defaultEmailBodyTemplate(): string {
  return 'Hello {{customer_name}},\n\nPlease find attached invoice {{invoice_number}}.\n\nThank you,\n{{business_name}}';
}

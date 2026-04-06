import { createCustomer, listCustomers, updateCustomer } from '../../../lib/db/tauriDb';
import { Customer } from '../../../lib/types/entities';

export async function searchCustomers(searchText: string): Promise<Customer[]> {
  return listCustomers(searchText);
}

export async function addCustomer(input: {
  businessName: string;
  billingAddress1: string;
  city: string;
  state: string;
  zip: string;
  email?: string;
}): Promise<Customer> {
  return createCustomer(input);
}

export async function editCustomer(input: {
  id: number;
  businessName: string;
  contactName?: string;
  billingAddress1: string;
  billingAddress2?: string;
  city: string;
  state: string;
  zip: string;
  email?: string;
}): Promise<Customer> {
  return updateCustomer(input);
}

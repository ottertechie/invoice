import { useEffect, useState } from 'react';
import { addCustomer, editCustomer, searchCustomers } from './services/customerRepository';
import { Customer } from '../../lib/types/entities';

export function CustomersScreen(): JSX.Element {
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [billingAddress1, setBillingAddress1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zip, setZip] = useState('');
  const [email, setEmail] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const reload = async (): Promise<void> => {
    const list = await searchCustomers(search);
    setCustomers(list);
  };

  useEffect(() => {
    reload();
  }, [search]);

  const clearForm = (): void => {
    setBusinessName('');
    setBillingAddress1('');
    setCity('');
    setState('');
    setZip('');
    setEmail('');
    setEditingId(null);
  };

  const startEdit = (customer: Customer): void => {
    setEditingId(customer.id);
    setBusinessName(customer.businessName);
    setBillingAddress1(customer.billingAddress1);
    setCity(customer.city);
    setState(customer.state);
    setZip(customer.zip);
    setEmail(customer.email ?? '');
  };

  const save = async (): Promise<void> => {
    if (!businessName || !billingAddress1 || !city || !state || !zip) return;

    if (editingId) {
      await editCustomer({
        id: editingId,
        businessName,
        billingAddress1,
        city,
        state,
        zip,
        email
      });
    } else {
      await addCustomer({ businessName, billingAddress1, city, state, zip, email });
    }

    clearForm();
    await reload();
  };

  return (
    <div className="card">
      <h2>Customers</h2>
      <div className="header-grid">
        <label>
          Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      <h3>{editingId ? 'Edit customer' : 'Add customer'}</h3>
      <div className="header-grid">
        <input placeholder="Business name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
        <input placeholder="Billing address 1" value={billingAddress1} onChange={(e) => setBillingAddress1(e.target.value)} />
        <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <input placeholder="State" value={state} onChange={(e) => setState(e.target.value)} />
        <input placeholder="ZIP" value={zip} onChange={(e) => setZip(e.target.value)} />
        <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="row-gap">
        <button onClick={save}>{editingId ? 'Update customer' : 'Save customer'}</button>
        {editingId && <button onClick={clearForm}>Cancel edit</button>}
      </div>

      <h3>Customer list</h3>
      <table className="invoice-table">
        <thead>
          <tr>
            <th>Business</th>
            <th>Address</th>
            <th>City/State</th>
            <th>ZIP</th>
            <th>Email</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td>{customer.businessName}</td>
              <td>{customer.billingAddress1}</td>
              <td>
                {customer.city}, {customer.state}
              </td>
              <td>{customer.zip}</td>
              <td>{customer.email ?? '-'}</td>
              <td>
                <button onClick={() => startEdit(customer)}>Edit</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { backupService } from '../backup/services/backupService';
import { BackupLogRecord, SavedBillingItem, TaxCategory } from '../../lib/types/entities';
import { loadDocumentSettings, saveDocumentSettings, FIXED_LOGO_PATH } from '../../lib/pdf/services/brandingAssetService';
import {
  addSavedBillingItem,
  editSavedBillingItem,
  fetchSavedBillingItems,
  removeSavedBillingItem
} from './services/savedBillingItemService';
import { centsToDollarsInput, parseDollarsToCents } from '../../lib/formatting/currencyInput';

export function SettingsScreen(): JSX.Element {
  const [businessName, setBusinessName] = useState('');
  const [businessAddress1, setBusinessAddress1] = useState('');
  const [businessAddress2, setBusinessAddress2] = useState('');
  const [businessCity, setBusinessCity] = useState('');
  const [businessState, setBusinessState] = useState('');
  const [businessZip, setBusinessZip] = useState('');
  const [invoiceFooterNotes, setInvoiceFooterNotes] = useState('');

  const [savedItems, setSavedItems] = useState<SavedBillingItem[]>([]);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [itemName, setItemName] = useState('');
  const [defaultPriceInput, setDefaultPriceInput] = useState('0.00');
  const [itemTaxCategory, setItemTaxCategory] = useState<TaxCategory>('NON_TAXABLE');

  const [backupEnabled, setBackupEnabled] = useState(false);
  const [backupNetworkPath, setBackupNetworkPath] = useState('');
  const [backupDayOfWeek, setBackupDayOfWeek] = useState('Monday');
  const [backupTimeLocal, setBackupTimeLocal] = useState('09:00');
  const [backupRetentionCount, setBackupRetentionCount] = useState(8);

  const [message, setMessage] = useState('');
  const [backupLogs, setBackupLogs] = useState<BackupLogRecord[]>([]);

  useEffect(() => {
    loadDocumentSettings().then((settings) => {
      setBusinessName(settings.businessName);
      setBusinessAddress1(settings.businessAddress1);
      setBusinessAddress2(settings.businessAddress2);
      setBusinessCity(settings.businessCity);
      setBusinessState(settings.businessState);
      setBusinessZip(settings.businessZip);
      setInvoiceFooterNotes(settings.invoiceFooterNotes ?? '');
    });

    fetchSavedBillingItems().then(setSavedItems);

    backupService.getStatus().then((status) => {
      setBackupEnabled(status.backupEnabled);
      setBackupNetworkPath(status.backupNetworkPath ?? '');
      setBackupDayOfWeek(status.backupDayOfWeek ?? 'Monday');
      setBackupTimeLocal(status.backupTimeLocal ?? '09:00');
      setBackupRetentionCount(status.backupRetentionCount || 8);
    });

    backupService.listLogs().then(setBackupLogs);
  }, []);

  const saveDocumentSection = async (): Promise<void> => {
    await saveDocumentSettings({
      businessName,
      businessAddress1,
      businessAddress2,
      businessCity,
      businessState,
      businessZip,
      invoiceFooterNotes
    });
    setMessage('Document settings saved.');
  };

  const clearItemForm = (): void => {
    setEditingItemId(null);
    setItemName('');
    setDefaultPriceInput('0.00');
    setItemTaxCategory('NON_TAXABLE');
  };

  const saveItem = async (): Promise<void> => {
    const defaultPriceCents = parseDollarsToCents(defaultPriceInput);
    if (editingItemId) {
      await editSavedBillingItem({ id: editingItemId, itemName, defaultPriceCents, taxCategory: itemTaxCategory });
      setMessage('Saved billing item updated.');
    } else {
      await addSavedBillingItem({ itemName, defaultPriceCents, taxCategory: itemTaxCategory });
      setMessage('Saved billing item added.');
    }
    setSavedItems(await fetchSavedBillingItems());
    clearItemForm();
  };

  const saveBackupSection = async (): Promise<void> => {
    await backupService.saveSettings({
      backupEnabled,
      backupNetworkPath,
      backupDayOfWeek,
      backupTimeLocal,
      backupRetentionCount
    });
    setMessage('Backup settings saved.');
  };

  const testDestination = async (): Promise<void> => {
    await backupService.testDestination(backupNetworkPath);
    setMessage('Backup destination is writable.');
  };

  const runBackupNow = async (): Promise<void> => {
    const result = await backupService.runNow();
    const logs = await backupService.listLogs();
    setBackupLogs(logs);
    if (result.status === 'success') {
      setMessage(`Backup succeeded: ${result.backupFilename}`);
      return;
    }

    setMessage(`Backup failed: ${result.errorMessage ?? 'Unknown error'}`);
  };

  return (
    <div className="card">
      <h2>Settings</h2>

      <h3>Document branding</h3>
      <div className="header-grid">
        <label>
          Business name
          <input value={businessName} onChange={(event) => setBusinessName(event.target.value)} />
        </label>
        <label>
          Address 1
          <input value={businessAddress1} onChange={(event) => setBusinessAddress1(event.target.value)} />
        </label>
        <label>
          Address 2
          <input value={businessAddress2} onChange={(event) => setBusinessAddress2(event.target.value)} />
        </label>
        <label>
          City
          <input value={businessCity} onChange={(event) => setBusinessCity(event.target.value)} />
        </label>
        <label>
          State
          <input value={businessState} onChange={(event) => setBusinessState(event.target.value)} />
        </label>
        <label>
          ZIP
          <input value={businessZip} onChange={(event) => setBusinessZip(event.target.value)} />
        </label>
      </div>
      <label>
        Invoice footer notes / payment terms
        <textarea value={invoiceFooterNotes} onChange={(event) => setInvoiceFooterNotes(event.target.value)} />
      </label>
      <p>Logo file is fixed to: {FIXED_LOGO_PATH}</p>
      <button onClick={saveDocumentSection}>Save document settings</button>

      <h3>Saved billing items</h3>
      <div className="header-grid">
        <input placeholder="Item name" value={itemName} onChange={(event) => setItemName(event.target.value)} />
        <input placeholder="Default price" value={defaultPriceInput} onChange={(event) => setDefaultPriceInput(event.target.value)} />
        <select value={itemTaxCategory} onChange={(event) => setItemTaxCategory(event.target.value as TaxCategory)}>
          <option value="NON_TAXABLE">Non-taxable</option>
          <option value="RATE_100">1.0%</option>
          <option value="RATE_635">6.35%</option>
        </select>
      </div>
      <div className="row-gap">
        <button onClick={saveItem}>{editingItemId ? 'Update item' : 'Add item'}</button>
        {editingItemId && <button onClick={clearItemForm}>Cancel edit</button>}
      </div>
      <table className="invoice-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Default price</th>
            <th>Tax category</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {savedItems.map((item) => (
            <tr key={item.id}>
              <td>{item.itemName}</td>
              <td>{centsToDollarsInput(item.defaultPriceCents)}</td>
              <td>{item.taxCategory}</td>
              <td className="row-gap">
                <button
                  onClick={() => {
                    setEditingItemId(item.id);
                    setItemName(item.itemName);
                    setDefaultPriceInput(centsToDollarsInput(item.defaultPriceCents));
                    setItemTaxCategory(item.taxCategory);
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={async () => {
                    await removeSavedBillingItem(item.id);
                    setSavedItems(await fetchSavedBillingItems());
                    setMessage('Saved billing item removed.');
                  }}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Backup settings</h3>
      <div className="header-grid">
        <label>
          Enabled
          <select value={backupEnabled ? 'yes' : 'no'} onChange={(event) => setBackupEnabled(event.target.value === 'yes')}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <label>
          Network destination path
          <input value={backupNetworkPath} onChange={(event) => setBackupNetworkPath(event.target.value)} />
        </label>
        <label>
          Day of week
          <select value={backupDayOfWeek} onChange={(event) => setBackupDayOfWeek(event.target.value)}>
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label>
          Time (local)
          <input value={backupTimeLocal} onChange={(event) => setBackupTimeLocal(event.target.value)} placeholder="09:00" />
        </label>
        <label>
          Retention count
          <input
            type="number"
            min={1}
            value={backupRetentionCount}
            onChange={(event) => setBackupRetentionCount(Number(event.target.value || 1))}
          />
        </label>
      </div>
      <div className="row-gap">
        <button onClick={saveBackupSection}>Save backup settings</button>
        <button onClick={testDestination}>Test backup destination</button>
        <button onClick={runBackupNow}>Run backup now</button>
      </div>

      {message && <p>{message}</p>}

      <h4>Recent backup logs</h4>
      {backupLogs.length === 0 ? (
        <p>No backup logs yet.</p>
      ) : (
        <table className="invoice-table">
          <thead>
            <tr>
              <th>Started</th>
              <th>Status</th>
              <th>File</th>
              <th>Size</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {backupLogs.map((log) => (
              <tr key={log.id}>
                <td>{log.startedAt}</td>
                <td>{log.status}</td>
                <td>{log.backupFilename ?? '-'}</td>
                <td>{log.fileSizeBytes ?? '-'}</td>
                <td>{log.errorMessage ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

import { useEffect, useState, type ChangeEvent } from 'react';
import { backupService } from '../backup/services/backupService';
import { BackupLogRecord } from '../../lib/types/entities';
import { loadDocumentSettings, saveDocumentSettings, uploadLogoAsset } from '../../lib/pdf/services/brandingAssetService';
import { emailService } from '../email/services/emailService';
import { defaultEmailBodyTemplate, defaultEmailSubjectTemplate } from '../../lib/domain/templates/emailTemplateService';

export function SettingsScreen(): JSX.Element {
  const [businessName, setBusinessName] = useState('');
  const [businessAddress1, setBusinessAddress1] = useState('');
  const [businessAddress2, setBusinessAddress2] = useState('');
  const [businessCity, setBusinessCity] = useState('');
  const [businessState, setBusinessState] = useState('');
  const [businessZip, setBusinessZip] = useState('');
  const [invoiceFooterNotes, setInvoiceFooterNotes] = useState('');
  const [logoAssetPath, setLogoAssetPath] = useState<string | null>(null);

  const [emailSubjectTemplate, setEmailSubjectTemplate] = useState(defaultEmailSubjectTemplate());
  const [emailBodyTemplate, setEmailBodyTemplate] = useState(defaultEmailBodyTemplate());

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
      setLogoAssetPath(settings.logoAssetPath);
      setInvoiceFooterNotes(settings.invoiceFooterNotes ?? '');
    });

    emailService.getSettings().then((settings) => {
      setEmailSubjectTemplate(settings.subjectTemplate || defaultEmailSubjectTemplate());
      setEmailBodyTemplate(settings.bodyTemplate || defaultEmailBodyTemplate());
    });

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
    const updated = await saveDocumentSettings({
      businessName,
      businessAddress1,
      businessAddress2,
      businessCity,
      businessState,
      businessZip,
      logoAssetPath,
      invoiceFooterNotes
    });
    setLogoAssetPath(updated.logoAssetPath);
    setMessage('Document settings saved.');
  };

  const saveEmailSection = async (): Promise<void> => {
    await emailService.saveSettings({
      subjectTemplate: emailSubjectTemplate,
      bodyTemplate: emailBodyTemplate
    });
    setMessage('Email templates saved.');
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

  const onLogoChange = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setMessage('Logo must be PNG or JPEG.');
      return;
    }

    const path = await uploadLogoAsset(file);
    setLogoAssetPath(path);
    setMessage('Logo uploaded into app-managed branding storage.');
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
      <input type="file" accept="image/png,image/jpeg" onChange={onLogoChange} />
      <p>Current logo path: {logoAssetPath ?? 'No logo configured.'}</p>
      <button onClick={saveDocumentSection}>Save document settings</button>

      <h3>Email templates</h3>
      <label>
        Subject template
        <input value={emailSubjectTemplate} onChange={(event) => setEmailSubjectTemplate(event.target.value)} />
      </label>
      <label>
        Body template
        <textarea value={emailBodyTemplate} onChange={(event) => setEmailBodyTemplate(event.target.value)} />
      </label>
      <button onClick={saveEmailSection}>Save email templates</button>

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

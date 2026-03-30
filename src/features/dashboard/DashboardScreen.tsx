import { useEffect, useState } from 'react';
import { BackupStatusView } from '../../lib/types/entities';
import { backupService } from '../backup/services/backupService';

export function DashboardScreen(): JSX.Element {
  const [backupStatus, setBackupStatus] = useState<BackupStatusView | null>(null);

  useEffect(() => {
    backupService.getStatus().then(setBackupStatus);
    backupService.runDueCheck().then(() => backupService.getStatus().then(setBackupStatus));
  }, []);

  return (
    <div className="card">
      <h2>Dashboard</h2>
      <p>Phase 4 backup and report foundation is now active.</p>

      <h3>Recent backup status</h3>
      <ul>
        <li>Enabled: {backupStatus?.backupEnabled ? 'Yes' : 'No'}</li>
        <li>Destination: {backupStatus?.backupNetworkPath ?? 'Not configured'}</li>
        <li>Last status: {backupStatus?.lastBackupStatus ?? 'No backup runs yet'}</li>
        <li>Last completed: {backupStatus?.lastBackupCompletedAt ?? '-'}</li>
        <li>Backup due now: {backupStatus?.backupDue ? 'Yes' : 'No'}</li>
        <li>Last error: {backupStatus?.lastBackupError ?? '-'}</li>
      </ul>
    </div>
  );
}

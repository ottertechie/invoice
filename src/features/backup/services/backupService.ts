import {
  getBackupStatus,
  listBackupLogs,
  runBackupNow,
  runScheduledBackupIfDue,
  saveBackupSettings,
  testBackupDestination
} from '../../../lib/db/tauriDb';

export const backupService = {
  getStatus: getBackupStatus,
  saveSettings: saveBackupSettings,
  testDestination: testBackupDestination,
  runNow: runBackupNow,
  runDueCheck: runScheduledBackupIfDue,
  listLogs: listBackupLogs
};

export interface BackupScheduleSettings {
  enabled: boolean;
  destinationNetworkPath: string;
  dayOfWeek: string;
  timeLocal: string;
  retentionCount: number;
}

export interface BackupResult {
  status: 'success' | 'failed';
  backupFilename: string;
  destinationPath: string;
  errorMessage?: string;
}

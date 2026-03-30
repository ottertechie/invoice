import { exportReportCsv, getReportBundle } from '../../../lib/db/tauriDb';

export const reportService = {
  loadBundle: getReportBundle,
  exportCsv: exportReportCsv
};

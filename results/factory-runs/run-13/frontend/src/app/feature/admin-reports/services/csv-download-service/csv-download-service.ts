import { DOCUMENT } from '@angular/common';
import { Service, inject } from '@angular/core';
import { REPORT_FILE } from '../../models/admin-reports.constants';

/** Saves a CSV text as a file of the browser's downloads: made on the client, nothing is sent (UC-22). */
@Service()
export class CsvDownloadService {
  private readonly document = inject(DOCUMENT);

  save(fileName: string, csv: string): void {
    const url = URL.createObjectURL(new Blob([csv], { type: REPORT_FILE.mimeType }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }
}

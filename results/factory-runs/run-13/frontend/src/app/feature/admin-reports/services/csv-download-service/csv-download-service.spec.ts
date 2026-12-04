import { describe, it, expect, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CsvDownloadService } from './csv-download-service';

describe('CsvDownloadService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('F-37 AC-2: saves the text as a file of the given name, then frees the address', async () => {
    let blob: Blob | undefined;
    URL.createObjectURL = (value: Blob | MediaSource): string => {
      blob = value as Blob;
      return 'blob:report';
    };
    const revoked: string[] = [];
    URL.revokeObjectURL = (url: string): void => void revoked.push(url);
    let saved: { name: string; href: string } | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved = { name: this.download, href: this.href };
    });

    TestBed.inject(CsvDownloadService).save('report.csv', 'a,b');

    expect(saved).toEqual({ name: 'report.csv', href: 'blob:report' });
    expect(await blob?.text()).toBe('a,b');
    expect(revoked).toEqual(['blob:report']);
  });
});

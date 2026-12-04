import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_PREVIEW_TEXT } from '../../models/product-preview.constants';
import type { PreviewServerViewModel } from '../../models/product-preview.model';
import { PreviewServer } from './preview-server';
import { PreviewServiceName, PreviewServiceState } from '@contracts';

const buildServer = (idle: boolean): PreviewServerViewModel => ({
  service: {
    name: PreviewServiceName.Backend,
    state: idle ? PreviewServiceState.Failed : PreviewServiceState.Running,
    url: 'http://localhost:3000',
    root: 'backend/',
    startedAt: null,
    detail: idle ? 'exited (code 1); see its log' : null,
    log: [],
  },
  label: PRODUCT_PREVIEW_TEXT.services.backend,
  state: idle ? PRODUCT_PREVIEW_TEXT.states.failed : PRODUCT_PREVIEW_TEXT.states.running,
  tone: 'bg-success-soft',
  idle,
  log: 'migrated',
});

describe('PreviewServer', () => {
  let fixture: ComponentFixture<PreviewServer>;
  const commands: string[] = [];

  beforeEach(async () => {
    commands.length = 0;
    await TestBed.configureTestingModule({ imports: [PreviewServer] }).compileComponents();
    fixture = TestBed.createComponent(PreviewServer);
    fixture.componentInstance.commanded.subscribe(item => commands.push(item));
  });

  const findButton = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (element: HTMLElement) => element.textContent?.trim() === label
    ) as HTMLButtonElement | undefined;

  it('shows a running server with its log and offers restart and stop', async () => {
    fixture.componentRef.setInput('server', buildServer(false));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('pre').textContent).toContain('migrated');
    findButton(PRODUCT_PREVIEW_TEXT.restart)?.click();
    expect(commands).toEqual(['restart']);
    expect(findButton(PRODUCT_PREVIEW_TEXT.start)).toBeUndefined();
  });

  it('shows why a server failed and offers to start it', async () => {
    fixture.componentRef.setInput('server', buildServer(true));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('exited (code 1)');
    findButton(PRODUCT_PREVIEW_TEXT.start)?.click();
    expect(commands).toEqual(['start']);
  });
});

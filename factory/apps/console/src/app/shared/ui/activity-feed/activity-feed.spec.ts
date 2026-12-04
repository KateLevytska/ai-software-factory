import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { FactoryEvent } from '@contracts';
import { ActivityFeed } from './activity-feed';
import { EventType } from '@contracts';

const buildEvent = (seq: number, to: string): FactoryEvent => ({
  seq,
  ts: '2026-11-18T10:00:00Z',
  type: EventType.TaskStateChanged,
  projectId: 'p',
  taskId: 'F-01',
  runId: null,
  data: { from: 'READY', to },
});

describe('ActivityFeed', () => {
  let fixture: ComponentFixture<ActivityFeed>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ActivityFeed] }).compileComponents();
    fixture = TestBed.createComponent(ActivityFeed);
  });

  it('lists events newest first within the limit', async () => {
    fixture.componentRef.setInput('events', [
      buildEvent(1, 'IN_PROGRESS'),
      buildEvent(2, 'VALIDATING'),
      buildEvent(3, 'DONE'),
    ]);
    fixture.componentRef.setInput('limit', 2);
    await fixture.whenStable();
    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')].map(
      (li: HTMLElement) => li.textContent ?? ''
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('Done');
    expect(items[1]).toContain('Open → Validating');
  });

  it('shows the empty text', async () => {
    fixture.componentRef.setInput('events', []);
    fixture.componentRef.setInput('emptyText', 'Nothing yet');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Nothing yet');
  });
});

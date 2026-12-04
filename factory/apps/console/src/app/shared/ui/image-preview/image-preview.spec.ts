import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ImagePreview } from './image-preview';

describe('ImagePreview', () => {
  it('shows the picture of the address as a labelled image', async () => {
    await TestBed.configureTestingModule({ imports: [ImagePreview] }).compileComponents();
    const fixture = TestBed.createComponent(ImagePreview);
    fixture.componentRef.setInput('url', 'blob:http://localhost/1');
    fixture.componentRef.setInput('label', 'Logo');
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Logo');
    expect(host.style.getPropertyValue('--preview-image')).toContain('blob:http://localhost/1');
  });
});

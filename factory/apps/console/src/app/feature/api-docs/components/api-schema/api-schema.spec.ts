import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiSchema } from './api-schema';

describe('ApiSchema', () => {
  let fixture: ComponentFixture<ApiSchema>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ApiSchema] }).compileComponents();
    fixture = TestBed.createComponent(ApiSchema);
  });

  it('shows the fields of an object with type, required and limits', async () => {
    fixture.componentRef.setInput('schema', {
      name: 'SignInRequest',
      description: null,
      values: [],
      fields: [{ name: 'email', type: 'string (email)', required: true, notes: 'format email' }],
    });
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('SignInRequest');
    expect(text).toContain('string (email)');
    expect(fixture.nativeElement.querySelector('[data-schema="SignInRequest"]').id).toBe(
      'schema-SignInRequest'
    );
  });

  it('shows the values of an enum', async () => {
    fixture.componentRef.setInput('schema', {
      name: 'Role',
      description: 'Who',
      values: ['CUSTOMER', 'ADMIN'],
      fields: [],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('CUSTOMER');
    expect(fixture.nativeElement.querySelector('table').classList).toContain('hidden');
  });
});

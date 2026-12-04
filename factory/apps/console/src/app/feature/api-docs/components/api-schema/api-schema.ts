import { Component, input } from '@angular/core';
import type { ApiSchemaViewModel } from '@shared/models/open-api.model';
import { API_DOCS_TEXT } from '../../models/api-docs.constants';

/** One schema of the contract: its fields with types and limits, or the values of an enum (case 47). */
@Component({
  selector: 'fc-api-schema',
  templateUrl: './api-schema.html',
})
export class ApiSchema {
  readonly schema = input.required<ApiSchemaViewModel>();

  protected readonly text = API_DOCS_TEXT;
}

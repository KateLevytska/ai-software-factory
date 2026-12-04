import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ProductConfig } from '../api/models';

/** The product's variables (product.variables.yaml), served by the API at /api/config and loaded at start. */
@Injectable({ providedIn: 'root' })
export class ProductConfigStore {
  private readonly http = inject(HttpClient);
  private readonly value = signal<ProductConfig | null>(null);

  get config(): ProductConfig {
    const config = this.value();
    if (!config) throw new Error('The product configuration is not loaded yet');
    return config;
  }

  async load(): Promise<void> {
    this.value.set(await firstValueFrom(this.http.get<ProductConfig>('/api/config')));
  }

  /** For tests. */
  set(config: ProductConfig): void {
    this.value.set(config);
  }

  amenityLabel(code: string): string {
    return this.config.catalog.amenities.find((amenity) => amenity.code === code)?.label ?? code;
  }

  categoryLabel(code: string): string {
    return this.config.catalog.roomCategories.find((category) => category.code === code)?.label ?? code;
  }
}

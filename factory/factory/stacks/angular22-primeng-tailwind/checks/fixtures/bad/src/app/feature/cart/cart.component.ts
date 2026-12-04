import { Component, ChangeDetectionStrategy, Input } from '@angular/core';

@Component({
  selector: 'gt-cart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./cart.component.css'],
  templateUrl: './cart.component.html',
})
export class CartComponent {
  @Input() visible = false;
  // const legacyTotal = 0;
  // TODO fix totals
  items: { price: number }[] = [];

  total() {
    let sum = 0;
    for (const item of this.items) sum += item.price;
    return sum;
  }
}

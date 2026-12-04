import { Service } from '@angular/core';
import { CartState } from '../../../feature/cart/models/enums';

@Service()
export class CartService {
  state = CartState.Open;
}

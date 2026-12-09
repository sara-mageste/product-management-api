import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product } from '../models/product.model';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardComponent {

  @Input() product!: Product;
  @Output() productClick = new EventEmitter<Product>();
  @Input() isSelected = false;
  @Input() isDeleteMode = false;

  onClick() {
    this.productClick.emit(this.product);
  }
  
}

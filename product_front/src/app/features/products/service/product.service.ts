import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product } from '../models/product.model';
import { environment } from '../../../../environments/environment';

export interface PagedProductResponse {
  products: Product[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  pageSize: number;
  sortBy: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {

  private readonly API_URL = `${environment.apiUrl}/api/products`;

  constructor(private http: HttpClient) {}

  // GET - Products with filters
  getProducts(paramsObj: any): Observable<PagedProductResponse>{

    let params = new HttpParams();

    Object.keys(paramsObj).forEach(key => {
      const value = paramsObj[key];

      if (Array.isArray(value)) {
        value.forEach(v => {
          params = params.append(key, v);
        });
      } else if (value !== null && value !== undefined) {
        params = params.set(key, value);
      }
    });

    return this.http.get<PagedProductResponse> (this.API_URL, {params});
  }

  //GET - Product by ID (Popup details)
  getProductById(id: number): Observable<Product>{
    return this.http.get<Product>(`${this.API_URL}/id/${id}`);
  }

  // PUT - Update Product
  updateProduct(product: Product): Observable<Product> {
    return this.http.put<Product>(`${this.API_URL}/id/${product.id}`, product);
  }

  // POST - Create Product
  createProduct(product: Product): Observable<Product> {
    return this.http.post<Product>(this.API_URL, product);
  }

  // DELETE - Product
  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/id/${id}`);
  }

  // DELETE - Selected Product
  deleteProducts(ids: number[]): Observable<void> {
    return this.http.request<void>('delete', `${this.API_URL}/bulk-delete`, {
      body: ids
    });
  }

}

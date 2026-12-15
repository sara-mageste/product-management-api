import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, ChangeDetectionStrategy, signal } from '@angular/core'; 
import { CommonModule } from '@angular/common'; 
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Product } from '../models/product.model'; 
import { Notification } from '../models/notification.model';

import { ProductStatus } from '../enums/product-status.enum'; 
import { ProductCategory } from '../enums/product-category.enum';

import { ProductService } from '../service/product.service';
import { NotificationService } from '../service/notification.service';
import { AuthService } from '../service/auth.service';

import { ProductCardComponent } from '../product-card/product-card'; 
import { ProductModalComponent } from '../product-modal/product-modal';
import { ConfirmationModalComponent } from '../confirmation-modal/confirmation-modal';
import { SideMenuComponent } from '../side-menu/side-menu';
import { ToastService } from '../service/toast.service';


@Component({
  selector: 'app-home',
  standalone: true,
  
  imports: [
    CommonModule, 
    FormsModule, 
    ProductCardComponent, 
    ProductModalComponent, 
    ConfirmationModalComponent, 
    SideMenuComponent
  ],

  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'handleClickOutSide($event)'
  }
})

export class HomeComponent implements OnInit, OnDestroy {

  // Product
  products = signal<Product[]>([]);

  loading = signal(true);
  errorMessage = signal('');

  ProductCategory = ProductCategory;
  ProductStatus = ProductStatus;

  // Pagination
  currentPage = signal(0);
  pageSize = signal(8);
  totalPages = signal(0);

  // Search
  searchTerm = signal('');
  isSearchOpen = signal(false); 

  // Filter
  isFilterOpen = signal(false);
  isCategoryOpen = signal(false);

  filters = signal({
    sortBy: null as string | null,
    status: null as ProductStatus | null,
    categories: [] as ProductCategory[],
    pageSize: null as number | null
  });

  // Modals
  isDetailsOpen = signal(false);
  isEditMode = signal(false);
  triedSave = signal(false);

  mode = signal<'view' | 'edit' | 'create'>('view');

  showExitConfirm = signal(false);
  showDeleteConfirm = signal(false);
  showBulkDeleteConfirm = signal(false);
  showDiscountInfo = signal(false);

  // Product State
  selectedProduct = signal<Product | null>(null);
  editableProduct = signal<Product | null>(null);

  // Delete Mode
  isDeleteMode = signal(false);
  selectedProducts = signal<number[]>([]);

  // Image
  imageError = signal('');
  selectedImageFile: File | null = null;

  // Side Menu
  isMenuOpen = signal(false);

  // Notifications
  hasUnreadNotifications = signal(false);
  private notificationsSubscription?: Subscription;

  // Promotions
  isPromotionsOpen = signal(false);
  
  // ViewChild
  @ViewChild('searchContainer') searchContainer!: ElementRef;
  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;
  @ViewChild('filterContainer') filterContainer!: ElementRef;

  constructor(
    private productService: ProductService,
    private notificationService: NotificationService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private toastService: ToastService
  ) {}

  // Lifecycle
  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    this.loadProducts(0);
    this.checkUnreadNotifications();

    this.notificationsSubscription =
    this.notificationService.notificationsUpdated$
      .subscribe(() => { 
        if (this.authService.isAuthenticated()) {
          this.checkUnreadNotifications();
        }
      });

    this.listenForProductNavigation();
  }

  ngOnDestroy(): void {
    this.notificationsSubscription?.unsubscribe();
  }

  //Click Outside Global
  handleClickOutSide(event: MouseEvent): void{
    if (!this.isSearchOpen() && !this.isFilterOpen()) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    if (target.closest('.modal-content')) {
      return;
    }

    if (
      this.isSearchOpen() &&
      !this.searchContainer?.nativeElement.contains(target)
    ){
      this.isSearchOpen.set(false);
    }

    if (
      this.isFilterOpen() &&
      !this.filterContainer?.nativeElement.contains(target)
    ){
      this.isFilterOpen.set(false);
    }

  }

  trackById(index: number, product: Product): number {
    return product.id!;
  }

  //Search
  toggleSearch() : void{
    this.isSearchOpen.update(v => !v);

    if (this.isSearchOpen()) {
      setTimeout(() => {
        this.searchInput?.nativeElement.focus();
      });
    } 
  }

  search(): void {
    this.currentPage.set(0);
    this.loadProductsWithFilters();
  }

  //Filter
  toggleFilter(): void{
    this.isFilterOpen.update(v => !v);
  }

  toggleCategoryDropdown(){
    this.isCategoryOpen.update(v => !v);
  }

  setSortBy (sortBy: string){
    this.filters.update(f => ({
      ...f,
      sortBy: f.sortBy === sortBy ? null : sortBy
    }));
    this.loadProductsWithFilters();
  }

  setStatus (status: ProductStatus){

    this.filters.update(f => {
      const nextStatus = f.status === status ? null : status;
      const nextSortBy =
        nextStatus === ProductStatus.OUT_OF_STOCK && f.sortBy?.includes('quantity')
          ? null
          : f.sortBy;

      return {
        ...f,
        status: nextStatus,
        sortBy: nextSortBy
      };
    });

    this.loadProductsWithFilters();
  }

  toggleCategory (category: ProductCategory){
    this.filters.update(f => {
      const exists = f.categories.includes(category);
      const categories = exists
        ? f.categories.filter(c => c !== category)
        : [...f.categories, category];
      return { ...f, categories };
    });

    this.loadProductsWithFilters();
  }

  selectCategory(category: ProductCategory) {
    const editable = this.editableProduct();
    if (!editable) return;

    editable.category = category;
    this.isCategoryOpen.set(false);
  }

  setPageSize(size: number){
    this.filters.update(f => ({ ...f, pageSize: size }));
    this.pageSize.set(size);
    this.currentPage.set(0);
    this.loadProductsWithFilters();
  }

  clearFilters(): void {
    this.filters.set({
      sortBy: null,
      status: null,
      categories: [],
      pageSize: null
    });

    this.pageSize.set(8);
    this.searchTerm.set('');

    this.loadProducts(0);
  }

  //API CALL
  loadProducts(page: number = 0 ): void {
    this.currentPage.set(page);
    this.loadProductsWithFilters();
  }

  loadProductsWithFilters(): void {
    this.loading.set(true);

    const currentFilters = this.filters();
    const params = {
      search: this.searchTerm()?.trim() || null,
      sortBy: currentFilters.sortBy,
      status: currentFilters.status,
      categories: currentFilters.categories,
      page: this.currentPage(),
      size: currentFilters.pageSize || this.pageSize()
  };

    this.productService.getProducts(params).subscribe({
      next: (response) => {
        this.products.set(response?.products ?? []);
        this.totalPages.set(response?.totalPages ?? 0);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Error loading products');
        this.loading.set(false);
      }
    });
  }

  //Pagination
  nextPage(): void {
    if (this.currentPage() < this.totalPages() - 1){
      this.currentPage.update(p => p + 1);
      this.loadProductsWithFilters();
    }
  }

  previousPage(): void {
    if (this.currentPage() > 0){
      this.currentPage.update(p => p - 1);
      this.loadProductsWithFilters();
    }
  }

  //Side Menu
  toggleMenu(): void {
    this.isMenuOpen.update(v => !v);
  }

  //Notifications
  checkUnreadNotifications() {
    if (!this.authService.isAuthenticated()) return;

    this.notificationService.getNotifications().subscribe({
      next: (notifications: Notification[]) => {
        this.hasUnreadNotifications.set(
          notifications.some((notification: Notification) => !notification.read)
        );
      },
      error: (err) => console.error('Error loading notifications', err)
    });
  }

  openProductFromNotification(productId: number): void {

    const product = this.products().find(p => p.id === productId);

     if (product) {
      this.handleProductClick(product);
      return;
    }

    this.openProductById(productId);
  }

  private listenForProductNavigation(): void {
    this.route.queryParams.subscribe(params => {
      const productId = Number(params['openProduct']);

      if (!productId) {
        return;
      }

      this.openProductById(productId);
    });
  }

  //Promotions
  togglePromotions(): void {
    this.isPromotionsOpen.set(true);
  }

  //Product Popup
  openCreateProduct() {
    this.editableProduct.set({
      name: '',
      code: '',
      price: 0,
      category: null,
      quantity: 0,
      status: ProductStatus.ACTIVE,
      description: '',
      imageUrl: null
    });

    this.selectedProduct.set(null);
    this.isDetailsOpen.set(true);
    this.isEditMode.set(true);
    this.mode.set('create');
    this.triedSave.set(false);
    this.imageError.set('');
  }
  
  openProductDetails(product: Product){

    this.imageError.set('');

    this.productService.getProductById(product.id!).subscribe({
      next: (response) => {
        const normalized = this.normalizeForEditing(response);
        this.selectedProduct.set(normalized);
        this.editableProduct.set({...normalized});
        this.isDetailsOpen.set(true);
        this.isEditMode.set(false);
        this.mode.set('view');
      },
      error: (err) => {
        this.toastService.show(err?.error?.message ?? 'Error loading product.', 'error');
      }
    });
  }

  openProductById(productId: number): void {
    this.productService.getProductById(productId).subscribe({
      next: (product) => {
        const normalized = this.normalizeForEditing(product);
        this.selectedProduct.set(normalized);
        this.editableProduct.set({ ...normalized});
        this.isDetailsOpen.set(true);
        this.isEditMode.set(false);
        this.mode.set('view');

         this.router.navigate([], {
          queryParams: {
            openProduct: null
          },
          queryParamsHandling: 'merge',
          replaceUrl: true
        });
      },
      error: (err) => {
        this.toastService.show(err?.error?.message ?? 'Error loading product.', 'error');
      }
    });
}

  enableEdit() {
    this.isEditMode.set(true);
    this.mode.set('edit');
  }

  cancelEdit() {
    const selected = this.selectedProduct();
    if (!selected) return;

    this.editableProduct.set({
      ...selected
    });

    this.isEditMode.set(false);
  }

  closeDetails(){
    this.isDetailsOpen.set(false);
    this.selectedProduct.set(null);
    this.editableProduct.set(null);
    this.triedSave.set(false);
    this.mode.set('view');
    this.imageError.set('');
  }

  handleCloseAttempt(){

    if (this.hasUnsavedChanges()) {
      this.showExitConfirm.set(true);
      return;
    }

    this.closeDetails();
  }

  confirmExit() {
  this.showExitConfirm.set(false);
  this.closeDetails();
  }

  cancelExit() {
    this.showExitConfirm.set(false);
  }

  private normalizeForEditing(product: Product): Product {
    const basePrice = product.originalPrice ?? product.price;
    return { ...product, price: basePrice };
  }

  //Validations
  hasUnsavedChanges(): boolean {
    const editable = this.editableProduct();
    if (!editable) return false;

    if (this.mode() === 'create') {
      return !!(
        editable.name ||
        editable.code ||
        editable.price ||
        editable.category ||
        editable.quantity ||
        editable.description ||
        editable.imageUrl
      );
    }

    if (this.mode() === 'edit' || this.mode() === 'view') {
      return JSON.stringify(editable) !== JSON.stringify(this.selectedProduct());
    }

    return false;
  }

  isCodeInvalid(): boolean {

    const code = this.editableProduct()?.code;

    if (!code) return false;

    const regex = /^\d{8,20}$/;

    return !regex.test(code);
  }

  toggleStatus(event:any) {
    const editable = this.editableProduct();
    if (!editable) return;

    const checked = event.target.checked;

    if(checked){
      editable.status = ProductStatus.ACTIVE;
    } else {
      editable.status = ProductStatus.INACTIVE;
    }
  }

  //Save Product
  saveChanges() {
    const editable = this.editableProduct();
    if(!editable) return;

    this.triedSave.set(true);

    //Required validation
    if (
      !editable.name ||
      !editable.code ||
      this.isCodeInvalid() ||
      !editable.price ||
      !editable.category ||
      !editable.quantity
    ){
      return;
    }

    //Rule quantity = 0 -> Status = OUT_OF_STOCK
    if (editable.quantity === 0) {
      editable.status = ProductStatus.OUT_OF_STOCK;
    }

    if (this.mode() === 'create') {
      this.productService.createProduct(editable).subscribe({
        next: (newProduct) => {
          const normalized = this.normalizeForEditing(newProduct);
          this.selectedProduct.set(normalized);
          this.editableProduct.set({ ...normalized });
          this.isEditMode.set(false);
          this.triedSave.set(false);
          this.closeDetails();
          this.loadProductsWithFilters();
          this.notificationService.notifyNotificationsUpdated();
          this.toastService.show('Product created successfully!');
        },
        error: (err) => {
          this.toastService.show(err?.error?.message ?? 'Error creating product.', 'error');
        }
      });
    } else {
      this.productService.updateProduct(editable).subscribe({
        next: (updatedProduct) => {
          const normalized = this.normalizeForEditing(updatedProduct);
          this.selectedProduct.set(normalized);
          this.editableProduct.set({ ...normalized });
          this.isEditMode.set(false);
          this.triedSave.set(false);
          this.loadProductsWithFilters();
          this.notificationService.notifyNotificationsUpdated();
        },
        error: (err) => {
          this.toastService.show(err?.error?.message ?? 'Error updating product.', 'error');
        }
      });
    }
  }

  //Discount
  toggleDiscountInfo(){
    this.showDiscountInfo.update(v => !v);
  }

  // Delete
  deleteProduct() {
    this.showDeleteConfirm.set(true);
  }

  confirmDelete() {
    const selected = this.selectedProduct();
    if (!selected) return;

    this.productService.deleteProduct(selected.id!).subscribe({
      next: () => {
        this.showDeleteConfirm.set(false);
        this.closeDetails();
        this.loadProductsWithFilters();
        this.toastService.show('Product removed successfully!');
      },
      error: (err) => {
        this.showDeleteConfirm.set(false);
        this.toastService.show(err?.error?.message ?? 'Error removing product.', 'error');
      }
    });

  }

  cancelDelete() {
    this.showDeleteConfirm.set(false);
  }

  toggleDeleteMode() {
    this.isDeleteMode.update(v => !v);

    if (!this.isDeleteMode()) {
      this.selectedProducts.set([]);
    }

  }

  toggleProductSelection(product: Product) {

    if (!product.id) return;

    this.selectedProducts.update(current => {
      const index = current.indexOf(product.id!);
      if (index > -1) {
        return current.filter(id => id !== product.id);
      }
      return [...current, product.id!];
    });

  }

  isProductSelected(productId: number): boolean {
    return this.selectedProducts().includes(productId);
  }

  handleProductClick(product: Product) {

    if (this.isDeleteMode()) {
      this.toggleProductSelection(product);
      return;
    }
    this.openProductDetails(product);
  }

  deleteSelectedProducts() {

    if (this.selectedProducts().length === 0) return;
    this.showBulkDeleteConfirm.set(true);
  }

  confirmBulkDelete() {
    this.productService.deleteProducts(this.selectedProducts()).subscribe({
        next: () => {
          this.showBulkDeleteConfirm.set(false);
          this.selectedProducts.set([]);
          this.isDeleteMode.set(false);
          this.loadProductsWithFilters();
          this.toastService.show('Products removed successfully!');
        },
        error: (err) => {
          console.error('Error deleting products', err);
          this.showBulkDeleteConfirm.set(false);
          this.toastService.show(err?.error?.message ?? 'Error deleting products.', 'error');
        }
      });
  }

  cancelBulkDelete() {
    this.showBulkDeleteConfirm.set(false);
  }

  // Image
  onImageSelected(event: Event) {

    this.imageError.set('');
    
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file || !this.editableProduct()) return;

    if (!file.type.startsWith('image/')) {
      this.imageError.set('Selected file must be an image.');
      return;
    }

    if (file.size > 5_000_000) { // 5MB
      this.imageError.set('Image must be smaller than 5MB.');
      return;
    }

    this.imageError.set('');
    this.selectedImageFile = file;

    const reader = new FileReader;

    reader.onload = () => {
      const base64 = reader.result as string;
      const editable = this.editableProduct();
      if (!editable) return;

      // New object references so the OnPush modal updates the preview
      this.editableProduct.set({ ...editable, imageUrl: base64 });

      const selected = this.selectedProduct();
      if (selected) {
        this.selectedProduct.set({ ...selected, imageUrl: base64 });
      }

      // Create mode has no id yet: the image is sent with the POST on save
      if (editable.id) {
        this.saveImage(base64);
      }
    };

    reader.readAsDataURL(file);
    input.value = '';
  }

  saveImage(base64: string) {
    const editable = this.editableProduct();
    if (!editable) return;

    const productToUpdate = { ...editable, imageUrl: base64 };

    this.productService.updateProduct(productToUpdate).subscribe({
      next: (updatedProduct) => {
        const normalized = this.normalizeForEditing(updatedProduct);
        this.selectedProduct.set({...normalized});
        this.editableProduct.set({...normalized});
        this.loadProductsWithFilters();
      },
      error: (err) => console.error("Error updating image", err),
    });
  }

  removeImage(){
    const editable = this.editableProduct();
    if (!editable) return;

    this.editableProduct.set({ ...editable, imageUrl: null });

    const selected = this.selectedProduct();
    if (selected) {
      this.selectedProduct.set({ ...selected, imageUrl: null });
    }

    if (!editable.id) return; // create mode: nothing to save yet

    this.productService.updateProduct({ ...editable, imageUrl: null }).subscribe({
      next: (updatedProduct) => {
        const normalized = this.normalizeForEditing(updatedProduct);
        this.selectedProduct.set({...normalized});
        this.editableProduct.set({...normalized});
        this.loadProductsWithFilters();
      },
      error: (err) => console.error("Error removing image", err),
    });
  }

}

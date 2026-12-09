import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, HostListener} from '@angular/core'; 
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
})

export class HomeComponent implements OnInit, OnDestroy {

  // Product
  products: Product[] = [];

  loading = true;
  errorMessage = '';

  ProductCategory = ProductCategory;
  ProductStatus = ProductStatus;

  // Pagination
  currentPage = 0;
  pageSize = 8;
  totalPages = 0;

  // Search
  searchTerm = '';
  isSearchOpen = false; 

  // Filter
  isFilterOpen = false;
  isCategoryOpen = false;

  filters = {
    sortBy: null as string | null,
    status: null as ProductStatus | null,
    categories: [] as ProductCategory[],
    pageSize: null as number | null
  };

  // Modals
  isDetailsOpen = false;
  isEditMode = false;
  triedSave = false;

  mode: 'view' | 'edit' | 'create' = 'view';

  showExitConfirm = false;
  showDeleteConfirm = false;
  showBulkDeleteConfirm = false;
  showDiscountInfo = false;

  // Product State
  selectedProduct: Product | null = null;
  editableProduct: Product | null = null;

  // Delete Mode
  isDeleteMode = false;
  selectedProducts: number[] = [];

  // Image
  imageError = '';
  selectedImageFile: File | null = null;

  // Side Menu
  isMenuOpen = false;

  // Notifications
  hasUnreadNotifications = false;
  private notificationsSubscription?: Subscription;

  // Promotions
  isPromotionsOpen = false;
  
  // ViewChild
  @ViewChild('searchContainer') searchContainer!: ElementRef;
  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;
  @ViewChild('filterContainer') filterContainer!: ElementRef;

  constructor(
    private productService: ProductService,
    private cdr: ChangeDetectorRef,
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
  @HostListener('document:click', ['$event'])
  
  handleClickOutSide(event: MouseEvent): void{
    
    const target = event.target as HTMLElement;

    if (target.closest('.modal-content')) {
      return;
    }

    if (
      this.isSearchOpen &&
      !this.searchContainer?.nativeElement.contains(target)
    ){
      this.isSearchOpen = false;
    }

    if (
      this.isFilterOpen &&
      !this.filterContainer?.nativeElement.contains(target)
    ){
      this.isFilterOpen = false;
    }

  }

  trackById(index: number, product: Product): number {
    return product.id!;
  }

  //Search
  toggleSearch() : void{
    this.isSearchOpen = !this.isSearchOpen;

    if (this.isSearchOpen) {
      setTimeout(() => {
        this.searchInput?.nativeElement.focus();
      });
    } 
  }

  search(): void {
    this.currentPage = 0;
    this.loadProductsWithFilters();
  }

  //Filter
  toggleFilter(): void{
    this.isFilterOpen = !this.isFilterOpen;
  }

  toggleCategoryDropdown(){
    this.isCategoryOpen = !this.isCategoryOpen
  }

  setSortBy (sortBy: string){
    this.filters.sortBy = this.filters.sortBy === sortBy ? null : sortBy;
    this.loadProductsWithFilters();
  }

  setStatus (status: ProductStatus){

    this.filters.status = this.filters.status === status ? null : status;

    // Rule: Disable quantity if OUT_OF_STOCK
    if (this.filters.status === ProductStatus.OUT_OF_STOCK && this.filters.sortBy?.includes ('quantity')){
      this.filters.sortBy = null;
    }

    this.loadProductsWithFilters();
  }

  toggleCategory (category: ProductCategory){
    const index = this.filters.categories.indexOf(category);

    if(index >= 0){
      this.filters.categories.splice(index,1);
    } else {
      this.filters.categories.push(category);
    }

    this.loadProductsWithFilters();
  }

  selectCategory(category: ProductCategory) {
    if (!this.editableProduct) return;

    this.editableProduct.category = category;
    this.isCategoryOpen = false;
  }

  setPageSize(size: number){
    this.filters.pageSize = size;
    this.pageSize = size;
    this.currentPage = 0;
    this.loadProductsWithFilters();
  }

  clearFilters(): void {
    this.filters.sortBy = null;
    this.filters.status = null;
    this.filters.categories = [];
    this.filters.pageSize = null;

    this.pageSize = 8;
    this.searchTerm = '';

    this.loadProducts(0);
  }

  //API CALL
  loadProducts(page: number = 0 ): void {
    this.currentPage = page;
    this.loadProductsWithFilters();
  }

  loadProductsWithFilters(): void {
    this.loading = true;

    const params = {
      search: this.searchTerm?.trim() || null,
      sortBy: this.filters.sortBy,
      status: this.filters.status,
      categories: this.filters.categories,
      page: this.currentPage,
      size: this.filters.pageSize || this.pageSize
  };

    this.productService.getProducts(params).subscribe({
      next: (response) => {
        this.products = response?.products ?? [];
        this.totalPages = response?.totalPages ?? 0;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Error loading products';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  //Pagination
  nextPage(): void {
    if (this.currentPage < this.totalPages - 1){
      this.currentPage++;
      this.loadProductsWithFilters();
    }
  }

  previousPage(): void {
    if (this.currentPage > 0){
      this.currentPage--;
      this.loadProductsWithFilters();
    }
  }

  //Side Menu
  toggleMenu(): void {
    this.isMenuOpen = !this.isMenuOpen;
  }

  //Notifications
  checkUnreadNotifications() {
    if (!this.authService.isAuthenticated()) return;

    this.notificationService.getNotifications().subscribe({
      next: (notifications: Notification[]) => {
        this.hasUnreadNotifications =
          notifications.some((notification: Notification) => !notification.read);
      },
      error: (err) => console.error('Error loading notifications', err)
    });
  }

  openProductFromNotification(productId: number): void {

    const product = this.products.find(p => p.id === productId);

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
    this.isPromotionsOpen = true;
  }

  //Product Popup
  openCreateProduct() {
    this.editableProduct = {
      name: '',
      code: '',
      price: 0,
      category: null,
      quantity: 0,
      status: ProductStatus.ACTIVE,
      description: '',
      imageUrl: null
    };

    this.selectedProduct = null;
    this.isDetailsOpen = true;
    this.isEditMode = true;
    this.mode = 'create';
    this.triedSave = false;
    this.imageError = '';
  }
  
  openProductDetails(product: Product){

    this.imageError = '';

    this.productService.getProductById(product.id!).subscribe({
      next: (response) => {
        const normalized = this.normalizeForEditing(response);
        this.selectedProduct = normalized;
        this.editableProduct = {...normalized};
        this.isDetailsOpen = true;
        this.isEditMode = false;
        this.mode = 'view';
        this.cdr.detectChanges();
      }
    });
  }

  openProductById(productId: number): void {
    this.productService.getProductById(productId).subscribe({
      next: (product) => {
        const normalized = this.normalizeForEditing(product);
        this.selectedProduct = normalized;
        this.editableProduct = { ...normalized};
        this.isDetailsOpen = true;
        this.isEditMode = false;
        this.mode = 'view';

         this.router.navigate([], {
          queryParams: {
            openProduct: null
          },
          queryParamsHandling: 'merge',
          replaceUrl: true
        });

        this.cdr.detectChanges();
      }
    });
}

  enableEdit() {
    this.isEditMode = true;
    this.mode = 'edit';
  }

  cancelEdit() {
    if (!this.selectedProduct) return;

    this.editableProduct = {
      ...this.selectedProduct
    };

    this.isEditMode = false;
  }

  closeDetails(){
    this.isDetailsOpen = false;
    this.selectedProduct = null;
    this.editableProduct = null;
    this.triedSave = false;
    this.mode = 'view';
    this.imageError = '';
  }

  handleCloseAttempt(){

    if (this.hasUnsavedChanges()) {
      this.showExitConfirm = true;
      return;
    }

    this.closeDetails();
  }

  confirmExit() {
  this.showExitConfirm = false;
  this.closeDetails();
  }

  cancelExit() {
    this.showExitConfirm = false;
  }

  private normalizeForEditing(product: Product): Product {
    const basePrice = product.originalPrice ?? product.price;
    return { ...product, price: basePrice };
  }

  //Validations
  hasUnsavedChanges(): boolean {
    if (!this.editableProduct) return false;

    if (this.mode === 'create') {
      return !!(
        this.editableProduct.name ||
        this.editableProduct.code ||
        this.editableProduct.price ||
        this.editableProduct.category ||
        this.editableProduct.quantity ||
        this.editableProduct.description ||
        this.editableProduct.imageUrl
      );
    }

    if (this.mode === 'edit' || this.mode === 'view') {
      return JSON.stringify(this.editableProduct) !== JSON.stringify(this.selectedProduct);
    }

    return false;
  }

  isCodeInvalid(): boolean {

    const code = this.editableProduct?.code;

    if (!code) return false;

    const regex = /^\d{8,20}$/;

    return !regex.test(code);
  }

  toggleStatus(event:any) {
    if (!this.editableProduct) return;

    const checked = event.target.checked;

    if(checked){
      this.editableProduct.status = ProductStatus.ACTIVE;
    } else {
      this.editableProduct.status = ProductStatus.INACTIVE;
    }
  }

  //Save Product
  saveChanges() {
    if(!this.editableProduct) return;

    this.triedSave = true;

    //Required validation
    if (
      !this.editableProduct.name ||
      !this.editableProduct.code ||
      this.isCodeInvalid() ||
      !this.editableProduct.price ||
      !this.editableProduct.category ||
      !this.editableProduct.quantity
    ){
      return;
    }

    //Rule quantity = 0 -> Status = OUT_OF_STOCK
    if (this.editableProduct.quantity === 0) {
      this.editableProduct.status = ProductStatus.OUT_OF_STOCK;
    }

    if (this.mode === 'create') {
      this.productService.createProduct(this.editableProduct).subscribe({
        next: (newProduct) => {
          const normalized = this.normalizeForEditing(newProduct);
          this.selectedProduct = normalized;
          this.editableProduct = { ...normalized };
          this.isEditMode = false;
          this.triedSave = false;
          this.closeDetails();
          this.loadProductsWithFilters();
          this.notificationService.notifyNotificationsUpdated();
          this.toastService.show('Product created successfully!');
        }
      });
    } else {
      this.productService.updateProduct(this.editableProduct).subscribe({
        next: (updatedProduct) => {
          const normalized = this.normalizeForEditing(updatedProduct);
          this.selectedProduct = normalized;
          this.editableProduct = { ...normalized };
          this.isEditMode = false;
          this.triedSave = false;
          this.loadProductsWithFilters();
          this.notificationService.notifyNotificationsUpdated();
        }
      });
    }
  }

  //Discount
  toggleDiscountInfo(){
    this.showDiscountInfo = !this.showDiscountInfo;
  }

  // Delete
  deleteProduct() {
    this.showDeleteConfirm = true;
  }

  confirmDelete() {

    if (!this.selectedProduct) return;

    this.productService.deleteProduct(this.selectedProduct.id!).subscribe(() => {
      this.showDeleteConfirm = false;
      this.closeDetails();
      this.loadProductsWithFilters();
      this.toastService.show('Product removed successfully!');
    });

  }

  cancelDelete() {
    this.showDeleteConfirm = false;
  }

  toggleDeleteMode() {
    this.isDeleteMode = !this.isDeleteMode;

    if (!this.isDeleteMode) {
      this.selectedProducts = [];
    }

  }

  toggleProductSelection(product: Product) {

    if (!product.id) return;

    const index = this.selectedProducts.indexOf(product.id);

    if (index > -1) {
      this.selectedProducts.splice(index, 1);
    } else {
      this.selectedProducts.push(product.id);
    }

  }

  isProductSelected(productId: number): boolean {
    return this.selectedProducts.includes(productId);
  }

  handleProductClick(product: Product) {

    if (this.isDeleteMode) {
      this.toggleProductSelection(product);
      return;
    }
    this.openProductDetails(product);
  }

  deleteSelectedProducts() {

    if (this.selectedProducts.length === 0) return;
    this.showBulkDeleteConfirm = true;
  }

  confirmBulkDelete() {
    this.productService.deleteProducts(this.selectedProducts).subscribe({
        next: () => {
          this.showBulkDeleteConfirm = false;
          this.selectedProducts = [];
          this.isDeleteMode = false;
          this.loadProductsWithFilters();
          this.toastService.show('Products removed successfully!');
        },
        error: (err) => {
          console.error('Error deleting products', err);
          alert(err.error?.message || 'Error deleting products');
        }
      });
  }

  cancelBulkDelete() {
    this.showBulkDeleteConfirm = false;
  }

  // Image
  onImageSelected(event: Event) {

    this.imageError = '';
    
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file || !this.editableProduct) return;

    if (!file.type.startsWith('image/')) {
      this.imageError = 'Selected file must be an image.';
      return;
    }

    if (file.size > 5_000_000) { // 5MB
      this.imageError = 'Image must be smaller than 5MB.';
      return;
    }

    this.imageError = '';
    this.selectedImageFile = file;

    const reader = new FileReader;

    reader.onload = () => {
      const base64 = reader.result as string;

      //Update preview immediately
      this.editableProduct!.imageUrl = base64;
      
      if (this.selectedProduct) {
      this.selectedProduct.imageUrl = base64;
    }

      this.cdr.detectChanges();
      this.saveImage(base64);
    };

    reader.readAsDataURL(file);
    input.value = '';
  }

  saveImage(base64: string) {
    if (!this.editableProduct) return;

    const productToUpdate = { ...this.editableProduct, imageUrl: base64 };

    this.productService.updateProduct(productToUpdate).subscribe({
      next: (updatedProduct) => {
        this.selectedProduct = {...updatedProduct};
        this.editableProduct = { ...updatedProduct};
        this.loadProductsWithFilters();
      },
      error: (err) => console.error("Error updating image", err),
    });
  }

  removeImage(){
    if (!this.editableProduct) return;

    this.editableProduct.imageUrl = null;
    this.selectedProduct!.imageUrl = null;

    const productToUpdate = {...this.editableProduct, imageUrl: null};

    this.productService.updateProduct(productToUpdate).subscribe({
      next: (updatedProduct) => {
        this.selectedProduct = {...updatedProduct};
        this.editableProduct = { ...updatedProduct};
        this.loadProductsWithFilters();
      },
      error: (err) => console.error("Error removing image", err),
    });
  }

}

import { Component, Input, Output, EventEmitter, ElementRef, ViewChild, OnDestroy, signal, computed, effect, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';

import { AboutMeComponent } from '../about-me/about-me';
import { NotificationsPopupComponent } from '../notifications/notifications-popup/notifications-popup';
import { Notification } from '../models/notification.model';
import { NotificationService } from '../service/notification.service';
import { NotificationDetailsModalComponent } from '../notifications/notifications-details-modal/notifications-details-modal';
import { AuthService } from '../service/auth.service';

@Component({
  selector: 'app-side-menu',
  standalone: true,
  templateUrl: './side-menu.html',
  styleUrls: ['./side-menu.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)'
  },
  imports: [
    AboutMeComponent,
    CommonModule,
    NotificationsPopupComponent,
    NotificationDetailsModalComponent
  ]
})
export class SideMenuComponent implements OnDestroy {

  @Input() isOpen = false;

  @Output() closeMenu = new EventEmitter<void>();
  @Output() openProductFromNotification = new EventEmitter<number>();
  @Output() unreadStateChange = new EventEmitter<boolean>();
  @Output() promotionsClicked = new EventEmitter<void>();

  @ViewChild('menuContainer')
  menuContainer!: ElementRef;

  isAboutOpen = signal(false);
  isNotificationsOpen = signal(false);
  notificationsEnabled = true;

  hasUnreadNotifications = signal (false);

  selectedNotification = signal<Notification | null>(null);
  isNotificationDetailsModalOpen = signal(false);

  private notificationsSubscription?: Subscription;

  profileName = computed(() => this.authService.currentUser()?.name ?? '');
  profileEmployeeCode = computed(() => this.authService.currentUser()?.employeeCode ?? '');
  profileAvatarImage = computed(() => {
    const avatarId = this.authService.currentUser()?.avatarId;
    return avatarId ? `images/avatars/avatar${avatarId}.png` : 'images/placeholder.png';
  });

  constructor(
    private notificationService: NotificationService, 
    private router: Router,
    private authService: AuthService
  ) {
    effect(() => {
      if (this.authService.isAuthenticated()) {
        this.startNotificationSync();
      } else {
        this.stopNotificationSync();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopNotificationSync();
  }

  private startNotificationSync(): void {
    if (!this.notificationsSubscription) {
      this.notificationsSubscription =
        this.notificationService.notificationsUpdated$.subscribe(() => {
          if (this.authService.isAuthenticated()) {
            this.refreshUnreadState();
          }
        });
    }

    this.refreshUnreadState();
  }

  private stopNotificationSync(): void {
    this.notificationsSubscription?.unsubscribe();
    this.notificationsSubscription = undefined;
    this.hasUnreadNotifications.set(false);
  }

  refreshUnreadState(): void {
    if (!this.authService.isAuthenticated()) return;

    this.notificationService.getNotifications().subscribe({
      next: (data) => {
        const unread = data.some(n => !n.read);
        this.hasUnreadNotifications.set(unread);
        this.unreadStateChange.emit(unread);
      },
      error: (err) => console.error('Error loading notifications', err)
    });
  }

  onNotificationsStateChange(hasUnread: boolean): void {
    this.hasUnreadNotifications.set(hasUnread);
    this.unreadStateChange.emit(hasUnread);
  }

  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen) return;
    const clickedInside = this.menuContainer.nativeElement.contains(event.target);
    if (!clickedInside) this.closeMenu.emit();
  }

  toggleAbout() {
    this.isAboutOpen.update(v => !v);
    if (this.isAboutOpen()) this.isNotificationsOpen.set(false);
  }

  toggleNotifications() {
    this.isNotificationsOpen.update(v => !v);
    if (this.isNotificationsOpen()) this.isAboutOpen.set(false);
  }

  openNotificationDetails(notification: Notification) {
    this.selectedNotification.set(notification);
    this.isNotificationDetailsModalOpen.set(true);
  }

  goToProductFromNotification(notification: Notification) {
    this.isNotificationDetailsModalOpen.set(false);
    this.isNotificationsOpen.set(false);
    this.openProductFromNotification.emit(notification.productId);
  }

  togglePromotions(): void {
    this.closeMenu.emit();
    this.router.navigate(['/promotions']);
  }

  logout(): void {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login'])
    });
  }
  
}
import { Component, Input, Output, EventEmitter, OnDestroy, effect, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Notification } from '../../models/notification.model';
import { NotificationService } from '../../service/notification.service';
import { AuthService } from '../../service/auth.service';

@Component({
  selector: 'app-notifications-popup',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notifications-popup.html',
  styleUrls: ['./notifications-popup.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationsPopupComponent implements OnDestroy {

  @Input() isOpen = false;
  @Output() close = new EventEmitter<void>();
  @Output() openNotificationDetails = new EventEmitter<any>();
  @Output() unreadStateChange = new EventEmitter<boolean>();

  notifications = signal<Notification[]>([]);
  loading = signal(false);

  private notificationsSubscription?: Subscription;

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
            this.loadNotifications();
          }
        });
    }

    this.loadNotifications();
  }

  private stopNotificationSync(): void {
    this.notificationsSubscription?.unsubscribe();
    this.notificationsSubscription = undefined;
    this.notifications.set([]);
  }

  loadNotifications(): void {
    if (!this.authService.isAuthenticated()) return;

    this.notificationService.getNotifications().subscribe({
      next: (data) => {
        this.notifications.set(data);
        this.unreadStateChange.emit(data.some(n => !n.read));
      },
      error: (err) => console.error('Error loading notifications', err)
    });
  }

  openNotification(notification: Notification) {
    this.markAsRead(notification);
    this.openNotificationDetails.emit(notification);
  }

  markAsRead(notification: Notification): void {
    if (notification.read || !this.authService.isAuthenticated()) return;

    this.notificationService.markAsRead(notification.id).subscribe({
      next: () => {
        this.notifications.update(items =>
          items.map(item => item.id === notification.id ? { ...item, read: true } : item)
        );
        this.unreadStateChange.emit(this.notifications().some(n => !n.read));
      },
      error: (err) => console.error('Error marking notification as read', err)
    });
  }

  markAllAsRead(): void {
    if (this.loading() || !this.authService.isAuthenticated()) return;
    this.loading.set(true);

    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update(items => items.map(n => ({ ...n, read: true })));
        this.loading.set(false);
        this.unreadStateChange.emit(false);
      },
      error: (err) => {
        console.error('Error marking all as read', err);
        this.loading.set(false);
      }
    });
  }

  goToHistory(): void {
    this.close.emit();
    this.router.navigate(['/notifications']);
  }
  
}
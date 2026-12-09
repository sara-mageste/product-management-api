import { Component, OnInit, ChangeDetectorRef, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';

import { Notification } from '../../models/notification.model';
import { NotificationService } from '../../service/notification.service';

import { NotificationDetailsComponent } from '../notification-details/notification-details';
import { ConfirmationModalComponent } from '../../confirmation-modal/confirmation-modal';

@Component({
  selector: 'app-notifications-history',
  standalone: true,
  imports: [
    CommonModule,
    NotificationDetailsComponent,
    ConfirmationModalComponent
  ],
  templateUrl: './notifications-history.html',
  styleUrls: ['./notifications-history.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationsHistoryComponent implements OnInit {

  notifications = signal<Notification[]>([]);
  loading = signal(false);

  currentPage = signal(0);
  pageSize = 8;
  totalPages = computed(() => Math.ceil(this.notifications().length / this.pageSize));
  pagedNotifications = computed(() => {
    const start = this.currentPage() * this.pageSize;
    return this.notifications().slice(start, start + this.pageSize);
  });

  showClearHistoryConfirm = signal(false);

  constructor(
    private notificationService: NotificationService,
    private location: Location,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.loading.set(true);

    this.notificationService.getAllNotifications().subscribe({
      next: (data) => {
        this.notifications.set(data);
        this.loading.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading notifications', err);
        this.loading.set(false);
        this.cdr.detectChanges();
      }
    });
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.update(page => page + 1);
    }
  }

  previousPage(): void {
    if (this.currentPage() > 0) {
      this.currentPage.update(page => page - 1);
    }
  }

  goBack(): void {
    this.location.back();
  }

  onNotificationAction(notification: Notification): void {
    this.router.navigate(['/'], { queryParams: { openProduct: notification.productId } });
  }

  openClearConfirm(): void {
    this.showClearHistoryConfirm.set(true);
  }

  confirmClearHistory(): void {
    this.notificationService.clearHistory().subscribe({
      next: () => {
        this.notifications.set([]);
        this.currentPage.set(0);
        this.showClearHistoryConfirm.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error clearing notifications history', err);
        this.showClearHistoryConfirm.set(false);
        this.cdr.detectChanges();
      }
    });
  }

  cancelClearHistory(): void {
    this.showClearHistoryConfirm.set(false);
  }
}
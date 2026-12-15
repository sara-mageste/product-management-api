import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable, Subject, of } from 'rxjs';
import { tap } from 'rxjs/operators';

import { Notification } from '../models/notification.model';
import { environment } from '../../../../environments/environment';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})

export class NotificationService {

  private apiUrl = `${environment.apiUrl}/notifications`;
  private notificationsUpdated = new Subject<void>();

  notificationsUpdated$ = this.notificationsUpdated.asObservable();

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getNotifications(): Observable<Notification[]> {
    if (!this.authService.isAuthenticated()) {
      return of([]);
    }

    return this.http.get<Notification[]>(this.apiUrl).pipe(
      tap(() => console.log('Notifications refreshed'))
    );
  }

  notifyNotificationsUpdated(): void {
    if (this.authService.isAuthenticated()) {
      this.notificationsUpdated.next();
    }
  }

  markAsRead(id: number): Observable<void> {
    if (!this.authService.isAuthenticated()) {
      return EMPTY;
    }

    return this.http.put<void>(`${this.apiUrl}/${id}/read`, {});
  }

  markAllAsRead(): Observable<void> {
    if (!this.authService.isAuthenticated()) {
      return EMPTY;
    }

    return this.http.put<void>(`${this.apiUrl}/mark-all-read`, {});
  }

  getAllNotifications(): Observable<Notification[]> {
    if (!this.authService.isAuthenticated()) {
      return of([]);
    }

    return this.http.get<Notification[]>(`${this.apiUrl}/history`).pipe(
      tap(() => console.log('All notifications refreshed'))
    );
  }

  clearHistory(): Observable<void> {
    if (!this.authService.isAuthenticated()) {
      return EMPTY;
    }

    return this.http.delete<void>(
      `${this.apiUrl}/history`
    );
  }

}
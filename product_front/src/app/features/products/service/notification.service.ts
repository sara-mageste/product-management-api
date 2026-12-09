import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';

import { Notification } from '../models/notification.model';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})

export class NotificationService {

  private apiUrl = `${environment.apiUrl}/notifications`;
  private notificationsUpdated = new BehaviorSubject<void>(undefined);

  notificationsUpdated$ = this.notificationsUpdated.asObservable();

  constructor(private http: HttpClient) {}

  getNotifications(): Observable<Notification[]> {
    return this.http.get<Notification[]>(this.apiUrl).pipe(
      tap(() => console.log('Notifications refreshed'))
    );
  }

  notifyNotificationsUpdated(): void {
    this.notificationsUpdated.next();
  }

  markAsRead(id: number) {
    return this.http.put(`${this.apiUrl}/${id}/read`, {});
  }

  markAllAsRead(): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/mark-all-read`, {});
  }

  getAllNotifications(): Observable<Notification[]> {
    return this.http.get<Notification[]>(`${this.apiUrl}/history`).pipe(
      tap(() => console.log('All notifications refreshed'))
    );
  }

  clearHistory() {
    return this.http.delete(
      `${this.apiUrl}/history`
    );
  }

}
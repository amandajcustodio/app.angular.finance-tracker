import { inject, Injectable, NgZone, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../http/api.service';

export type PushState = 'unsupported' | 'denied' | 'disabled' | 'enabled';

const TOKEN_KEY = 'financeflow.pushToken';

/**
 * Notificações de vencimento:
 *  - No APK (Capacitor): Firebase Cloud Messaging via @capacitor/push-notifications.
 *  - No navegador/PWA: Web Push pelo service worker do Angular.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly api = inject(ApiService);
  private readonly swPush = inject(SwPush, { optional: true });
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);

  readonly state = signal<PushState>('disabled');
  private listenersReady = false;

  readonly isNative = Capacitor.isNativePlatform();

  async refreshState(): Promise<void> {
    if (this.isNative) {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      const perm = await PushNotifications.checkPermissions();
      this.state.set(perm.receive === 'denied' ? 'denied' : this.savedToken() ? 'enabled' : 'disabled');
      if (this.savedToken()) {
        await this.setupNativeListeners();
      }
      return;
    }
    if (!this.swPush?.isEnabled || !('Notification' in window)) {
      this.state.set('unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      this.state.set('denied');
      return;
    }
    const sub = await firstValueFrom(this.swPush.subscription);
    this.state.set(sub ? 'enabled' : 'disabled');
  }

  async enable(): Promise<void> {
    if (this.isNative) {
      await this.enableNative();
    } else {
      await this.enableWeb();
    }
    await this.refreshState();
  }

  async unregister(): Promise<void> {
    if (this.isNative) {
      const token = this.savedToken();
      if (token) {
        await firstValueFrom(this.api.delete('/push/devices', { token })).catch(() => undefined);
        localStorage.removeItem(TOKEN_KEY);
      }
      const { PushNotifications } = await import('@capacitor/push-notifications');
      await PushNotifications.unregister().catch(() => undefined);
    } else if (this.swPush?.isEnabled) {
      const sub = await firstValueFrom(this.swPush.subscription);
      if (sub) {
        await firstValueFrom(this.api.delete('/push/devices', { token: sub.endpoint })).catch(() => undefined);
        await this.swPush.unsubscribe().catch(() => undefined);
      }
    }
    this.state.set('disabled');
  }

  sendTest(): Promise<{ sent: number }> {
    return firstValueFrom(this.api.post<{ sent: number }>('/push/test'));
  }

  private async enableWeb(): Promise<void> {
    if (!this.swPush?.isEnabled) {
      throw new Error('Instale o app (Adicionar à tela inicial) para receber notificações.');
    }
    const { vapid_public_key } = await firstValueFrom(
      this.api.get<{ vapid_public_key: string | null }>('/push/config'),
    );
    if (!vapid_public_key) {
      throw new Error('Notificações ainda não configuradas no servidor.');
    }
    const sub = await this.swPush.requestSubscription({ serverPublicKey: vapid_public_key });
    await firstValueFrom(this.api.post('/push/devices', { platform: 'web', subscription: sub.toJSON() }));
  }

  private async enableNative(): Promise<void> {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') {
      throw new Error('Permissão de notificação negada. Ative nas configurações do Android.');
    }
    await PushNotifications.createChannel({
      id: 'due-dates',
      name: 'Vencimentos',
      description: 'Lembretes de contas a pagar e receber',
      importance: 4,
      visibility: 0, // privado na tela de bloqueio
    }).catch(() => undefined);

    const token = await new Promise<string>((resolve, reject) => {
      void PushNotifications.addListener('registration', (t) => resolve(t.value));
      void PushNotifications.addListener('registrationError', (e) => reject(new Error(e.error)));
      void PushNotifications.register();
    });
    await firstValueFrom(this.api.post('/push/devices', { platform: 'android', token }));
    localStorage.setItem(TOKEN_KEY, token);
    await this.setupNativeListeners();
  }

  private async setupNativeListeners(): Promise<void> {
    if (this.listenersReady) {
      return;
    }
    this.listenersReady = true;
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const url = (action.notification.data as { url?: string } | undefined)?.url;
      if (url?.startsWith('/')) {
        this.zone.run(() => void this.router.navigateByUrl(url));
      }
    });
  }

  private savedToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
}

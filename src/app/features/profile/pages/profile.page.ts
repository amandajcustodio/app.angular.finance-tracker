import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UserService } from '../../../core/services/user.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PushService } from '../../../core/services/push.service';
import { ThemePreference, ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { USER_STATUS_LABELS } from '../../../core/utils/labels';
import { PASSWORD_HINT, strongPassword } from '../../../core/utils/password.utils';
import { PasswordToggleComponent } from '../../../shared/components/password-toggle/password-toggle.component';

@Component({
  selector: 'app-profile-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    PasswordToggleComponent,
  ],
  templateUrl: './profile.page.html',
  styles: `
    .sections { display: grid; gap: 1rem; max-width: 720px; }
    h2 { margin: 0 0 0.25rem; font-size: 1.05rem; }
    p.muted { margin: 0 0 1rem; }
    .row-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .danger { border: 1px solid var(--danger-soft); }
  `,
})
export class ProfilePage implements OnInit {
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly push = inject(PushService);
  readonly theme = inject(ThemeService);
  readonly themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Escuro' },
    { value: 'system', label: 'Automático' },
  ];

  readonly saving = signal(false);
  readonly savingPassword = signal(false);
  readonly pushBusy = signal(false);
  readonly statusLabels = USER_STATUS_LABELS;
  readonly passwordHint = PASSWORD_HINT;
  readonly user = this.users.profile;

  readonly form = this.fb.nonNullable.group({
    name: [this.user()?.name ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
  });

  readonly passwordForm = this.fb.nonNullable.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, strongPassword, Validators.maxLength(128)]],
    confirm: ['', Validators.required],
  });

  ngOnInit(): void {
    void this.push.refreshState();
  }

  save(): void {
    if (this.form.invalid) {
      return;
    }
    this.saving.set(true);
    this.users.updateName(this.form.controls.name.value).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success('Perfil atualizado.');
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }

  changePassword(): void {
    const { current, next, confirm } = this.passwordForm.getRawValue();
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    if (next !== confirm) {
      this.toast.error('A confirmação não confere com a nova senha.');
      return;
    }
    this.savingPassword.set(true);
    this.users.changePassword(current, next).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.passwordForm.reset();
        this.toast.success('Senha alterada. Outros aparelhos foram desconectados.');
      },
      error: (err: Error) => {
        this.savingPassword.set(false);
        this.toast.error(err.message);
      },
    });
  }

  async enablePush(): Promise<void> {
    this.pushBusy.set(true);
    try {
      await this.push.enable();
      this.toast.success('Notificações ativadas.');
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.pushBusy.set(false);
    }
  }

  async disablePush(): Promise<void> {
    this.pushBusy.set(true);
    await this.push.unregister().finally(() => this.pushBusy.set(false));
    this.toast.success('Notificações desativadas neste aparelho.');
  }

  async testPush(): Promise<void> {
    try {
      const { sent } = await this.push.sendTest();
      if (sent) {
        this.toast.success('Notificação de teste enviada.');
      } else {
        this.toast.error('Nenhum aparelho recebeu a notificação.');
      }
    } catch (err) {
      this.toast.error((err as Error).message);
    }
  }

  async remove(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Excluir sua conta?',
      message:
        'Sua conta será desativada, todas as sessões encerradas e a integração bancária removida. Para reativar, fale com quem administra o app.',
      confirmLabel: 'Excluir conta',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.users.softDelete().subscribe({
      next: () => {
        this.toast.success('Conta excluída.');
        this.auth.clearLocal();
        window.location.assign('/login');
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}

import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { LucideCheck, LucideCircle } from '@lucide/angular';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { PASSWORD_RULES, strongPassword } from '../../core/utils/password.utils';
import { PasswordToggleComponent } from '../../shared/components/password-toggle/password-toggle.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-register-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    LucideCheck,
    LucideCircle,
    PasswordToggleComponent,
    ThemeToggleComponent,
  ],
  templateUrl: './register.page.html',
  styleUrl: './login.page.scss',
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly rules = PASSWORD_RULES;
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, strongPassword, Validators.maxLength(128)]],
    confirm: ['', Validators.required],
  });
  readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  submit(): void {
    const { name, email, password, confirm } = this.form.getRawValue();
    if (this.form.invalid || !name.trim() || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    if (password !== confirm) {
      this.toast.error('A confirmação não confere com a senha.');
      return;
    }
    this.loading.set(true);
    this.auth.register(name, email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Conta criada. Bem-vinda(o) ao Finance Tracker!');
        void this.router.navigate(['/dashboard']);
      },
      error: (err: Error) => {
        this.loading.set(false);
        this.toast.error(err.message || 'Não foi possível criar a conta.');
      },
    });
  }
}

import { Component, inject, signal, effect, OnDestroy, ElementRef, Injector, viewChild, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { StoreService } from '../../services/store.service';
import { SocialAuthService } from '../../services/social-auth.service';

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './auth-modal.component.html',
  styleUrl: './auth-modal.component.css'
})
export class AuthModalComponent implements OnDestroy {
  store = inject(StoreService);
  private socialAuth = inject(SocialAuthService);
  private injector = inject(Injector);

  // Host for Google's official Sign-In button (rendered by Google Identity Services)
  googleButtonHost = viewChild<ElementRef<HTMLDivElement>>('googleButtonHost');
  private mountedGoogleHost: HTMLElement | null = null;

  showPassword = signal<boolean>(false);
  isLoading = signal<boolean>(false);
  errorMessage = signal<string>('');
  successMessage = signal<string>('');
  canResendVerification = signal<boolean>(false);
  verificationUrl = signal<string | null>(null);

  // Login Form
  loginForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)])
  });

  // Signup Form
  signupForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.minLength(2)]),
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)]),
    phone: new FormControl(''),
    city: new FormControl('')
  });

  // Forgot Password Form
  forgotForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email])
  });

  // Reset Password Form
  resetForm = new FormGroup({
    token: new FormControl('', [Validators.required, Validators.minLength(6)]),
    newPassword: new FormControl('', [Validators.required, Validators.minLength(6)])
  });

  constructor() {
    effect(() => {
      const isOpen = this.store.isAuthModalOpen();
      const mode = this.store.authMode();
      if (typeof document !== 'undefined') {
        if (isOpen) {
          document.body.style.overflow = 'hidden';
          this.errorMessage.set('');
          this.successMessage.set('');
        } else {
          document.body.style.overflow = '';
        }
      }
      if (isOpen && (mode === 'login' || mode === 'signup')) {
        afterNextRender(() => this.mountGoogleButton(), { injector: this.injector });
      }
    });
  }

  /** Renders Google's button once per modal host so a real click opens the popup. */
  private mountGoogleButton(): void {
    const host = this.googleButtonHost()?.nativeElement;
    if (!host) return;
    if (this.mountedGoogleHost === host && host.childElementCount > 0) return;
    this.mountedGoogleHost = host;
    this.socialAuth.renderGoogleButton(host, idToken => void this.handleGoogleCredential(idToken))
      .catch(err => this.errorMessage.set(err instanceof Error ? err.message : 'Google sign-in could not be loaded.'));
  }

  private async handleGoogleCredential(idToken: string): Promise<void> {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    try {
      const res = await this.store.loginWithGoogleToken(idToken);
      if (!res.success) this.errorMessage.set(res.message || 'Google sign-in failed.');
    } finally {
      this.isLoading.set(false);
    }
  }

  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  switchTo(mode: 'login' | 'signup' | 'forgot' | 'reset') {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.canResendVerification.set(false);
    this.verificationUrl.set(null);
    this.store.authMode.set(mode);
  }

  async handleLogin() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const { email, password } = this.loginForm.value;
      const res = await this.store.loginWithEmail('', email!, password!);
      if (!res.success) {
        this.errorMessage.set(res.message || 'Invalid email or password.');
        this.canResendVerification.set(/verify your email/i.test(res.message || ''));
      }
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Login failed.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async handleSignup() {
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const { name, email, password, phone, city } = this.signupForm.value;
      const res = await this.store.registerWithEmail(
        name!,
        email!,
        password!,
        phone || '',
        city || '',
        ''
      );
      if (!res.success) {
        this.errorMessage.set(res.message || 'Signup failed.');
        this.canResendVerification.set(/account was created/i.test(res.message || ''));
      } else {
        this.successMessage.set(res.message || 'Check your email for the verification link.');
        this.canResendVerification.set(true);
        this.verificationUrl.set(res.verificationUrl || null);
      }
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Registration failed.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async handleResendVerification() {
    const email = this.store.authMode() === 'login'
      ? this.loginForm.controls.email.value
      : this.signupForm.controls.email.value;
    if (!email || this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const result = await this.store.requestVerificationEmail(email);
      if (result.success) {
        this.successMessage.set(result.message);
        this.verificationUrl.set(result.verificationUrl || null);
      }
      else this.errorMessage.set(result.message);
    } finally {
      this.isLoading.set(false);
    }
  }

  async handleForgot() {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    try {
      const { email } = this.forgotForm.value;
      const res = await this.store.requestPasswordReset(email!);
      if (res.success) {
        this.successMessage.set(res.message || 'Password reset instructions have been dispatched.');
        if (res.debugToken) {
          this.resetForm.patchValue({ token: res.debugToken });
        }
        // Auto transition to reset token form after 2 seconds or allow clicking
        setTimeout(() => {
          this.switchTo('reset');
        }, 1500);
      } else {
        this.errorMessage.set(res.message || 'Failed to dispatch reset request.');
      }
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Failed to request reset.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async handleReset() {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    try {
      const { token, newPassword } = this.resetForm.value;
      const res = await this.store.completePasswordReset(token!, newPassword!);
      if (res.success) {
        this.successMessage.set('Password successfully updated! Please sign in with your new password.');
        setTimeout(() => {
          this.switchTo('login');
        }, 1200);
      } else {
        this.errorMessage.set(res.message || 'Failed to reset password.');
      }
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Reset failed.');
    } finally {
      this.isLoading.set(false);
    }
  }
}

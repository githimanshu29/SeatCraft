import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import {
  useForm,
  type FieldError,
  type FieldValues,
  type Path,
  type UseFormRegister,
  type UseFormSetError,
} from 'react-hook-form';
import { mapApiError } from '../../lib/apiErrors';
import { useLoginMutation, useRegisterMutation } from './authApi';
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from './authSchemas';

interface FormErrorBanner {
  message: string;
  requestId: string | null;
}

function applyServerError<T extends FieldValues>(
  err: unknown,
  allowedFields: readonly Path<T>[],
  setError: UseFormSetError<T>,
  setBanner: (banner: FormErrorBanner) => void,
) {
  const mapped = mapApiError(err);
  if (mapped.code === 'RATE_LIMITED') {
    setBanner({
      message: 'Too many attempts. Wait about a minute and try again.',
      requestId: null,
    });
    return;
  }
  if (mapped.code === 'EMAIL_TAKEN' && allowedFields.includes('email' as Path<T>)) {
    setError('email' as Path<T>, { message: mapped.message });
    return;
  }
  let assignedField = false;
  for (const [field, message] of Object.entries(mapped.fieldErrors)) {
    if (allowedFields.includes(field as Path<T>)) {
      setError(field as Path<T>, { message });
      assignedField = true;
    }
  }
  if (!assignedField) {
    setBanner({ message: mapped.message, requestId: mapped.requestId });
  }
}

interface TextFieldProps<T extends FieldValues> {
  label: string;
  name: Path<T>;
  type?: 'text' | 'email' | 'password';
  autoComplete: string;
  register: UseFormRegister<T>;
  error?: FieldError;
  isPassword?: boolean;
}

function AuthField<T extends FieldValues>({
  label,
  name,
  type = 'text',
  autoComplete,
  register,
  error,
  isPassword = false,
}: TextFieldProps<T>) {
  const inputId = useId();
  const errorId = useId();
  const [revealed, setRevealed] = useState(false);
  const inputType = isPassword ? (revealed ? 'text' : 'password') : type;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          {label}
        </label>
        {isPassword ? (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-pressed={revealed}
            className="text-xs font-medium text-accent underline-offset-2 hover:underline"
          >
            {revealed ? 'Hide' : 'Show'}
          </button>
        ) : null}
      </div>
      <input
        id={inputId}
        type={inputType}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
        {...register(name)}
      />
      {error?.message ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}

function BannerAlert({ banner }: { banner: FormErrorBanner | null }) {
  if (!banner) {
    return null;
  }
  return (
    <div
      role="alert"
      className="rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      <p>{banner.message}</p>
      {banner.requestId ? (
        <p className="mt-1 font-mono text-xs text-ink-muted">Ref: {banner.requestId}</p>
      ) : null}
    </div>
  );
}

/** Sign-in form bound to POST /api/auth/login. */
export function SignInForm() {
  const [login, { isLoading }] = useLoginMutation();
  const [banner, setBanner] = useState<FormErrorBanner | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await login(values).unwrap();
    } catch (err) {
      applyServerError(err, ['email', 'password'], setError, setBanner);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <BannerAlert banner={banner} />
      <AuthField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        register={register}
        error={errors.email}
      />
      <AuthField
        label="Password"
        name="password"
        autoComplete="current-password"
        register={register}
        error={errors.password}
        isPassword
      />
      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-control bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}

/** Account registration form bound to POST /api/auth/register. */
export function CreateAccountForm() {
  const [registerUser, { isLoading }] = useRegisterMutation();
  const [banner, setBanner] = useState<FormErrorBanner | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await registerUser(values).unwrap();
    } catch (err) {
      applyServerError(err, ['name', 'email', 'password'], setError, setBanner);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <BannerAlert banner={banner} />
      <AuthField
        label="Name"
        name="name"
        autoComplete="name"
        register={register}
        error={errors.name}
      />
      <AuthField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        register={register}
        error={errors.email}
      />
      <AuthField
        label="Password"
        name="password"
        autoComplete="new-password"
        register={register}
        error={errors.password}
        isPassword
      />
      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-control bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? 'Creating account...' : 'Create account'}
      </button>
    </form>
  );
}

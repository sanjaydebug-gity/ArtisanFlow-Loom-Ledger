import {
  forwardRef,
  useId,
  useRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

interface FieldWrapperProps {
  label?: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}

export function FieldWrapper({
  label,
  helpText,
  error,
  required,
  htmlFor,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
          {label}
          {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : (
        helpText && <p className="text-xs text-ink-muted">{helpText}</p>
      )}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helpText?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, helpText, error, required, id, className = '', ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <FieldWrapper
        label={label}
        helpText={helpText}
        error={error}
        required={required}
        htmlFor={inputId}
      >
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[48px] md:min-h-[42px] rounded-input border bg-surface px-3.5 py-2 text-base md:text-sm text-ink placeholder:text-ink-muted/70 transition-colors ${
            error ? 'border-danger focus:ring-danger' : 'border-border'
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  },
);
Input.displayName = 'Input';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helpText?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, helpText, error, required, id, className = '', children, ...props }, ref) => {
    const autoId = useId();
    const selectId = id ?? autoId;
    return (
      <FieldWrapper
        label={label}
        helpText={helpText}
        error={error}
        required={required}
        htmlFor={selectId}
      >
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[48px] md:min-h-[42px] rounded-input border bg-surface px-3 py-2 text-base md:text-sm text-ink ${
            error ? 'border-danger' : 'border-border'
          } ${className}`}
          {...props}
        >
          {children}
        </select>
      </FieldWrapper>
    );
  },
);
Select.displayName = 'Select';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helpText?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helpText, error, required, id, className = '', ...props }, ref) => {
    const autoId = useId();
    const areaId = id ?? autoId;
    return (
      <FieldWrapper
        label={label}
        helpText={helpText}
        error={error}
        required={required}
        htmlFor={areaId}
      >
        <textarea
          ref={ref}
          id={areaId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[96px] rounded-input border bg-surface px-3.5 py-2.5 text-base md:text-sm text-ink placeholder:text-ink-muted/70 ${
            error ? 'border-danger' : 'border-border'
          } ${className}`}
          {...props}
        />
      </FieldWrapper>
    );
  },
);
Textarea.displayName = 'Textarea';

export function OtpInput({
  length = 6,
  value,
  onChange,
  label,
}: {
  length?: number;
  value: string;
  onChange: (val: string) => void;
  label?: string;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const handleChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = clean.slice(0, length);
      onChange(next);
      const focusIdx = Math.min(length - 1, next.length - 1);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const arr = digits.slice();
    arr[idx] = clean;
    onChange(arr.join(''));
    if (clean && idx < length - 1) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  return (
    <div className="space-y-2">
      {label && <span className="block text-sm font-medium text-ink">{label}</span>}
      <div className="flex items-center gap-2" dir="ltr">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            aria-label={`Digit ${idx + 1}`}
            value={digit}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
                inputsRef.current[idx - 1]?.focus();
              }
            }}
            className="h-12 w-11 sm:h-13 sm:w-12 rounded-input border border-border bg-surface text-center font-display text-lg font-bold tabular-nums text-ink focus:border-primary"
          />
        ))}
      </div>
    </div>
  );
}

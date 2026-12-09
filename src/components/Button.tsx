import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  leftIcon,
  rightIcon,
  children,
  className = '',
  type = 'button',
  ...props
}) => {
  const baseClasses = 'inline-flex items-center justify-center font-semibold rounded-lg transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed';

  const variantClasses = {
    primary: 'bg-[#A0673A] text-[#FFF6E8] hover:bg-[#85522c] active:bg-[#6b4426] shadow-sm',
    secondary: 'bg-[#FFF6E8] text-[#3E2A1F] border border-[px] border-[#6B4426] hover:bg-[#F4D9B6] active:bg-[#ebd2b0] shadow-sm',
    tertiary: 'bg-transparent text-[#3E2A1F] underline underline-offset-2 hover:text-[#6B4426] hover:bg-[#F4D9B6]/30',
    destructive: 'bg-[#B91C1C] text-[#FFF6E8] hover:bg-[#991B1B] active:bg-[#7F1D1D] shadow-sm',
  };

  const sizeClasses = {
    sm: 'text-[0.875rem] px-[0.75em] py-[0.5em] min-h-[2.25rem]',
    md: 'text-[1rem] px-[1em] py-[0.625em] min-h-[2.75rem]',
    lg: 'text-[1.125rem] px-[1.25em] py-[0.75em] min-h-[3.25rem]',
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="inline-flex items-center gap-2">
          <svg
            className="animate-spin -ml-1 mr-2 h-[1.125rem] w-[1.125rem] text-current"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
          <span>Loading...</span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-2">
          {leftIcon && <span aria-hidden="true">{leftIcon}</span>}
          <span>{children}</span>
          {rightIcon && <span aria-hidden="true">{rightIcon}</span>}
        </span>
      )}
    </button>
  );
};

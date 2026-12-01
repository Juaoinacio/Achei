'use client';

import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'lilac' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: string; // Boxicons class name, ex: "bx-plus"
  rightIcon?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center gap-1.5 font-bold rounded-lg min-h-[44px] sm:min-h-0 transition-all duration-[90ms] shadow-xs cursor-pointer select-none active:translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100 disabled:active:translate-y-0';

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'px-2.5 py-1.5 text-xs min-h-[44px] sm:min-h-[32px]',
    md: 'px-4 py-2.5 text-xs sm:text-sm min-h-[44px] sm:min-h-[40px]',
    lg: 'px-6 py-3 text-sm sm:text-base min-h-[44px] sm:min-h-[48px]',
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary: 'bg-brand-yellow hover:bg-brand-yellowHover text-brand-dark font-extrabold shadow-xs',
    secondary: 'bg-brand-blue hover:bg-brand-blueHover text-white font-bold shadow-xs',
    lilac: 'bg-brand-lilac hover:bg-brand-lilacHover text-white font-bold shadow-xs',
    outline: 'bg-white hover:bg-slate-100 text-brand-dark border border-brand-gray hover:border-slate-300 font-bold',
    ghost: 'bg-transparent hover:bg-slate-200 text-slate-700 font-semibold shadow-none',
    danger: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <i className="bx bx-loader-alt animate-spin text-base"></i>
      ) : (
        leftIcon && <i className={`bx ${leftIcon} text-base`}></i>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <i className={`bx ${rightIcon} text-base`}></i>}
    </button>
  );
};

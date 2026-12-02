'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  children,
  footer,
  maxWidth = 'md',
}) => {
  const [isMobile, setIsMobile] = useState(false);
  const dragControls = useDragControls();

  useEffect(() => {
    function checkMobile() {
      setIsMobile(window.innerWidth < 1024);
    }
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4 overflow-x-hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-brand-dark/70 backdrop-blur-xs"
            onClick={onClose}
          />

          {/* Modal / Bottom Sheet Drawer */}
          <motion.div
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 100 || info.velocity.y > 500)) {
                onClose();
              }
            }}
            initial={
              isMobile
                ? { y: '100%', opacity: 1 }
                : { scale: 0.96, opacity: 0 }
            }
            animate={
              isMobile
                ? { y: 0, opacity: 1 }
                : { scale: 1, opacity: 1 }
            }
            exit={
              isMobile
                ? { y: '100%', opacity: 0.8 }
                : { scale: 0.96, opacity: 0 }
            }
            transition={{
              duration: 0.18,
              ease: [0.2, 0.8, 0.2, 1],
            }}
            className={`relative bg-white border border-brand-gray rounded-t-3xl lg:rounded-2xl w-full ${maxWidthClasses[maxWidth]} shadow-2xl overflow-hidden z-10 max-h-[90vh] lg:max-h-[85vh] flex flex-col my-0 lg:my-8 transform-gpu`}
          >
            {/* Mobile Tactile Handle (Alça Tátil) exclusiva para Drag to Dismiss sem conflito de rolagem */}
            <div
              onPointerDown={(e) => {
                if (isMobile) dragControls.start(e);
              }}
              className="lg:hidden w-full pt-3 pb-2 flex justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none"
              aria-label="Arrastar para fechar"
            >
              <div className="w-12 h-1.5 bg-slate-300 rounded-full" />
            </div>

            {/* Header */}
            <div className="p-4 sm:p-5 lg:p-6 border-b border-brand-gray flex items-start justify-between bg-slate-50/60 shrink-0">
              <div className="space-y-1 pr-2">
                {badge && <div className="mb-1">{badge}</div>}
                <h3 id="dialog-title" className="text-base sm:text-lg font-bold text-brand-dark leading-snug">
                  {title}
                </h3>
                {subtitle && <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] lg:w-9 lg:h-9 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-brand-dark flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                aria-label="Fechar diálogo"
              >
                <i className="bx bx-x text-xl"></i>
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 lg:p-6 overflow-y-auto custom-scrollbar flex-1">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="p-4 sm:p-5 lg:p-6 border-t border-brand-gray bg-slate-50/60 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

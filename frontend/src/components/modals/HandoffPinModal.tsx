'use client';

import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { Item } from '../../types';
import { confirmPinDelivery, getCurrentUser, ApiError } from '../../services/api';
import { Dialog, Button } from '../ui';

interface HandoffPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item: Item | null;
  claimId?: string;
}

export const HandoffPinModal: React.FC<HandoffPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  item,
  claimId,
}) => {
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  if (!item) return null;

  const targetClaimId = claimId || item.activeClaimId || null;

  function triggerShake() {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 450);
  }

  function handleDigitChange(index: number, val: string) {
    if (submitting) return;
    const clean = val.replace(/\D/g, '').slice(-1);
    const newDigits = [...digits];
    newDigits[index] = clean;
    setDigits(newDigits);

    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (submitting) return;
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    if (submitting) return;
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasteData) return;

    const newDigits = [...digits];
    for (let i = 0; i < pasteData.length; i++) {
      newDigits[i] = pasteData[i];
    }
    setDigits(newDigits);
    const nextFocus = Math.min(pasteData.length, 5);
    inputRefs.current[nextFocus]?.focus();
  }

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (submitting) return;
    const user = getCurrentUser();
    if (!user) {
      if (typeof window !== 'undefined') {
        window.location.href = '/login?redirect=/';
      }
      return;
    }

    if (!targetClaimId) {
      setErrorMsg('Não há reivindicação ativa vinculada a este item para validação de PIN.');
      triggerShake();
      return;
    }
    const code = digits.join('');
    if (code.length !== 6) {
      setErrorMsg('Por favor, digite os 6 números do PIN de entrega.');
      triggerShake();
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      await confirmPinDelivery(targetClaimId, code);
      setIsSuccess(true);
      setTimeout(() => {
        setDigits(['', '', '', '', '', '']);
        setIsSuccess(false);
        onSuccess();
        onClose();
      }, 1500);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        const isCooldown =
          err.status === 429 ||
          err.code === 'PIN_ATTEMPTS_EXCEEDED' ||
          err.code === 'RATE_LIMIT_EXCEEDED';
        const isPinError =
          err.code === 'INVALID_PIN' ||
          err.code === 'EXPIRED_PIN' ||
          err.status === 400 ||
          err.status === 422;

        if (isCooldown) {
          triggerShake();
          setErrorMsg(
            err.code === 'PIN_ATTEMPTS_EXCEEDED'
              ? 'Limite de tentativas excedido: a validação deste PIN foi bloqueada temporariamente. Aguarde o cooldown ou solicite um novo código.'
              : 'Muitas tentativas em sequência. Aguarde alguns instantes antes de tentar validar o PIN novamente.'
          );
        } else if (isPinError) {
          triggerShake();
          setErrorMsg(
            err.code === 'EXPIRED_PIN'
              ? 'Este código PIN expirou. Peça ao proprietário para gerar um novo código.'
              : err.message || 'Código PIN inválido. Verifique os 6 dígitos e tente novamente.'
          );
        } else {
          setErrorMsg(err.message || 'Erro ao validar o código PIN.');
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Código PIN inválido ou expirado.';
        if (
          msg.includes('INVALID_PIN') ||
          msg.includes('EXPIRED_PIN') ||
          msg.includes('PIN_ATTEMPTS_EXCEEDED') ||
          msg.includes('RATE_LIMIT_EXCEEDED') ||
          msg.toLowerCase().includes('inválido') ||
          msg.toLowerCase().includes('expirado')
        ) {
          triggerShake();
        }
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onClose}
        disabled={submitting}
      >
        Voltar
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        leftIcon="bx-check-circle"
        onClick={() => handleSubmit()}
        isLoading={submitting}
        disabled={submitting || digits.join('').length !== 6 || !targetClaimId}
      >
        Validar Devolução
      </Button>
    </>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Confirmar Entrega Presencial"
      subtitle="Digite o PIN de 6 dígitos informado pelo proprietário para liberar a entrega."
      badge={
        <div className="w-10 h-10 rounded-full bg-blue-100 text-brand-blue flex items-center justify-center text-xl mb-1">
          <i className="bx bx-key"></i>
        </div>
      }
      footer={footer}
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Caso não haja claim ativa vinculada ao item */}
        {!targetClaimId && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl flex items-start gap-2.5">
            <i className="bx bx-info-circle text-lg text-amber-700 shrink-0 mt-0.5"></i>
            <div>
              <p className="font-bold">Aguardando Solicitação de Retirada</p>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Nenhuma reivindicação ativa foi localizada para este pertence. O proprietário deve solicitar a retirada clicando em <strong>&quot;É meu!&quot;</strong> para gerar o código PIN.
              </p>
            </div>
          </div>
        )}

        {/* Mensagem de Erro com Animação Shake */}
        <motion.div
          animate={{ x: isShaking ? [-8, 8, -6, 6, -3, 3, 0] : 0 }}
          transition={{ duration: 0.4 }}
        >
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <i className="bx bx-error-circle text-base shrink-0"></i>
              <span>{errorMsg}</span>
            </div>
          )}
        </motion.div>

        {/* Celebração SVG checkmark (stroke-dasharray) + badge +20 Unopoints na confirmação bem-sucedida */}
        {isSuccess ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 bg-blue-50 border border-brand-blue/30 text-brand-blue text-center rounded-2xl space-y-3"
          >
            <div className="w-16 h-16 mx-auto flex items-center justify-center">
              <svg className="w-16 h-16 text-brand-blue" viewBox="0 0 52 52">
                <circle
                  className="stroke-current opacity-20"
                  cx="26"
                  cy="26"
                  r="24"
                  fill="none"
                  strokeWidth="3"
                />
                <motion.path
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  fill="none"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14 27l8 8 16-16"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <h4 className="font-extrabold text-sm text-brand-dark">PIN Validado com Sucesso!</h4>
              <p className="text-xs text-slate-600">Pertence marcado como devolvido.</p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand-yellow text-brand-dark font-extrabold text-xs rounded-full shadow-xs">
              <i className="bx bxs-star text-brand-dark"></i>
              <span>+20 Unopoints Creditados</span>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Destaque de Gamificação e Recompensa */}
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-50 to-amber-50/50 border border-blue-100 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-brand-yellow text-brand-dark font-extrabold flex items-center justify-center text-sm shadow-xs shrink-0">
                +20
              </div>
              <div className="text-xs">
                <p className="font-bold text-brand-dark">Recompensa Comunitária</p>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  A validação conclui o resgate, marca como <strong>DEVOLVIDO</strong> e credita <strong>+20 Unopoints</strong> para quem devolveu (+5 na entrega pela portaria).
                </p>
              </div>
            </div>

            {/* 6-digit OTP Inputs (sem expor PIN em data-* ou logs) */}
            <div className="space-y-2 pt-2">
              <label className="block text-center text-xs font-bold text-brand-dark uppercase tracking-wider">
                Código PIN de Confirmação (6 Dígitos)
              </label>

              <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                {digits.map((digit, idx) => (
                  <React.Fragment key={idx}>
                    {idx === 3 && <span className="text-slate-300 font-bold text-lg">-</span>}
                    <input
                      ref={(el) => { inputRefs.current[idx] = el; }}
                      type="password"
                      inputMode="numeric"
                      maxLength={1}
                      autoComplete="off"
                      disabled={submitting || !targetClaimId}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={idx === 0 ? handlePaste : undefined}
                      className="w-10 h-12 sm:w-12 sm:h-14 text-center text-xl font-extrabold text-brand-dark bg-slate-50 border-2 border-brand-gray rounded-xl focus:border-brand-blue focus:bg-white focus:outline-none transition-all shadow-xs disabled:opacity-40"
                    />
                  </React.Fragment>
                ))}
              </div>

              <p className="text-center text-[11px] text-slate-400 pt-1">
                Pertence: <strong>{item.title}</strong>
              </p>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};

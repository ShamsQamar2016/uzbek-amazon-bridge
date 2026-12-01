"use client";

import { useFormStatus } from "react-dom";

type Action = (form: FormData) => void | Promise<void>;

/**
 * Форма юборилаётганда тугмани ўчиради ва «...» матнини кўрсатади (икки марта босилмасин).
 * Битта формада бир нечта тугма бўлса, ҳар бирига formAction беринг — матн фақат босилганида алмашади.
 */
export function SubmitButton({
  children,
  pendingLabel,
  className = "btn",
  formAction,
  disabled,
}: {
  children: React.ReactNode;
  pendingLabel: string;
  className?: string;
  formAction?: Action;
  disabled?: boolean;
}) {
  const { pending, action } = useFormStatus();
  const mine = pending && (!formAction || action === formAction);
  return (
    <button
      type="submit"
      className={className}
      formAction={formAction}
      disabled={disabled || pending}
      aria-busy={mine || undefined}
    >
      {mine ? pendingLabel : children}
    </button>
  );
}

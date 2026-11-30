"use client";

import { useEffect, useRef, useState } from "react";

export interface PasswordLabels {
  show: string; // «Паролни кўрсатиш»
  hide: string; // «Паролни яшириш»
}

interface Props {
  id: string;
  name: string;
  labels: PasswordLabels;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  value?: string;
  onChange?: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  /** Бўш бўлмаса, форма юборилмайди ва браузер шу хабарни кўрсатади. */
  customValidity?: string;
}

/** Парол майдони + «кўз» тугмаси (паролни кўрсатиш / яшириш). */
export function PasswordField({
  id,
  name,
  labels,
  autoComplete,
  minLength,
  value,
  onChange,
  invalid,
  describedBy,
  customValidity = "",
}: Props) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.setCustomValidity(customValidity);
  }, [customValidity]);
  return (
    <div className="password-wrap">
      <input
        ref={ref}
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        minLength={minLength}
        required
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? labels.hide : labels.show}
        aria-pressed={visible}
        aria-controls={id}
        title={visible ? labels.hide : labels.show}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

/** Рўйхатдан ўтиш: парол ва уни такрорлаш, мос келмаса дарҳол огоҳлантиради. */
export function NewPasswordFields({
  labels,
  passwordLabel,
  confirmLabel,
  minHint,
  mismatchText,
}: {
  labels: PasswordLabels;
  passwordLabel: string;
  confirmLabel: string;
  minHint: string;
  mismatchText: string;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <>
      <div>
        <label htmlFor="password">
          {passwordLabel} <span className="hint">({minHint})</span>
        </label>
        <PasswordField
          id="password"
          name="password"
          labels={labels}
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={setPassword}
        />
      </div>
      <div>
        <label htmlFor="passwordConfirm">{confirmLabel}</label>
        <PasswordField
          id="passwordConfirm"
          name="passwordConfirm"
          labels={labels}
          autoComplete="new-password"
          minLength={8}
          value={confirm}
          onChange={setConfirm}
          invalid={mismatch}
          describedBy="password-mismatch"
          customValidity={password !== confirm ? mismatchText : ""}
        />
        <p id="password-mismatch" className="field-error" aria-live="polite">
          {mismatch ? mismatchText : ""}
        </p>
      </div>
    </>
  );
}

function EyeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

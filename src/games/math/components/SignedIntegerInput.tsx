import { useRef } from "react";
import { toggleIntegerSign } from "../signedInteger";
import styles from "./SignedIntegerInput.module.scss";

interface SignedIntegerInputProps {
  id?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

export function SignedIntegerInput({ id, placeholder, value, onChange }: SignedIntegerInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={styles.row}>
      <button
        type="button"
        className={styles.sign}
        aria-label="Cambiar signo"
        aria-pressed={/^[-−]/.test(value.trim())}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          onChange(toggleIntegerSign(value));
          inputRef.current?.focus({ preventScroll: true });
        }}
      >
        +/−
      </button>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={id ? undefined : placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readPastedText, type CustomReadingText } from "../utils/plainTextFile";
import styles from "./PasteReadingText.module.scss";

export function PasteReadingText({ disabled, onLoad }: {
  disabled: boolean;
  onLoad: (text: CustomReadingText) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [prepared, setPrepared] = useState<CustomReadingText | null>(null);
  const [error, setError] = useState("");

  const receive = (text: string) => {
    setPrepared(null);
    setError("");
    try { setPrepared(readPastedText(text)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "No se ha podido cargar el texto."); }
  };
  const close = () => {
    dialogRef.current?.close();
    setPrepared(null);
    setError("");
    triggerRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  useEffect(() => { if (disabled) dialogRef.current?.close(); }, [disabled]);

  return <>
    <button ref={triggerRef} type="button" disabled={disabled} onClick={() => {
      setPrepared(null); setError("");
      dialogRef.current?.showModal();
      // Focus during the user's tap, which is important for mobile paste menus.
      textareaRef.current?.focus();
    }}>Pegar texto</button>
    {createPortal(<dialog ref={dialogRef} className={styles.dialog} aria-labelledby="reading-paste-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <h2 id="reading-paste-title">Pegar texto propio</h2>
      <p id="reading-paste-help">Pega con Ctrl+V o Cmd+V. En el móvil, mantén pulsado el campo y elige Pegar, o usa la opción del teclado.</p>
      <label className={styles.field}>
        <span>Pega aquí tu texto</span>
        <textarea ref={textareaRef} rows={3} value="" aria-describedby="reading-paste-help reading-paste-status"
          placeholder="Pega aquí. Se cargará sin mostrar el documento completo." spellCheck={false} autoCapitalize="off" autoComplete="off"
          onPaste={event => {
            const text = event.clipboardData.getData("text/plain");
            if (text) { event.preventDefault(); receive(text); }
            else { setPrepared(null); setError("El portapapeles no contiene texto. Copia un texto e inténtalo de nuevo."); }
          }}
          // Native input is also accepted when a mobile keyboard inserts clipboard text.
          onChange={event => { if (event.currentTarget.value) receive(event.currentTarget.value); }} />
      </label>
      <p id="reading-paste-status" role="status">{prepared
        ? `Texto preparado · ${prepared.text.length.toLocaleString("es-ES")} caracteres`
        : "Máximo 10 MB. El texto se utiliza solo en este navegador."}</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <button type="button" onClick={close}>Cancelar</button>
        <button type="button" disabled={!prepared || disabled} onClick={() => {
          if (!prepared || disabled) return;
          onLoad(prepared); close();
        }}>Usar texto</button>
      </div>
    </dialog>, document.body)}
  </>;
}

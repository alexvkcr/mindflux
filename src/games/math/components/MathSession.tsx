import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PrimaryButton } from "../../../components/ui/PrimaryButton";
import styles from "../MathGame.module.scss";

interface MathSessionProps {
  title: string;
  running: boolean;
  finished: boolean;
  onClose: () => void;
  onRestart: () => void;
  children: ReactNode;
}

/** Give each active math game its own viewport without resetting its configuration. */
export function MathSession({ title, running, finished, onClose, onRestart, children }: MathSessionProps) {
  const open = running || finished;
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const element = panel.current;
    if (!element) return;
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById("root");
    const oldHtml = html.style.overflow;
    const oldBody = body.style.overflow;
    const oldInert = root?.inert;
    const focused = document.activeElement;
    const x = window.scrollX;
    const y = window.scrollY;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (root) root.inert = true;
    const viewport = window.visualViewport;
    const resize = () => {
      element.style.height = `${viewport?.height ?? window.innerHeight}px`;
      element.style.width = `${viewport?.width ?? window.innerWidth}px`;
      element.style.top = `${viewport?.offsetTop ?? 0}px`;
      element.style.left = `${viewport?.offsetLeft ?? 0}px`;
    };
    resize();
    window.addEventListener("resize", resize);
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    element.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("resize", resize);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      html.style.overflow = oldHtml;
      body.style.overflow = oldBody;
      if (root) root.inert = oldInert ?? false;
      window.scrollTo(x, y);
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    };
  }, [open]);
  if (!open) return <div className={styles.container}>{children}</div>;
  return createPortal(
    <div className={`${styles.container} ${styles.session}`} ref={panel} tabIndex={-1}
      role="dialog" aria-modal="true" aria-label={title} data-math-session>
      <header className={styles.sessionHeader}>
        <h2>{title}</h2>
        <div className={styles.sessionActions}>
          {finished && !running && <PrimaryButton onClick={onRestart}>Reiniciar</PrimaryButton>}
          <button type="button" className={styles.explanationBtn} onClick={onClose}>{running ? "Alto" : "Cerrar"}</button>
        </div>
      </header>
      {children}
    </div>, document.body
  );
}

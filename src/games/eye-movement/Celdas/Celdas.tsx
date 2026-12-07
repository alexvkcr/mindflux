import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CellsBoard } from "./CellsBoard";
import { CellsControls } from "./CellsControls";
import { DEFAULT_CONFIG, type Config } from "./engine";
import { useCellsSession } from "./useCellsSession";
import styles from "./Celdas.module.scss";

export function Celdas({ running, onFinished }: { running: boolean; onFinished: () => void }) {
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const snapshot = useCellsSession(running, config, onFinished);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stop = useCallback(() => onFinished(), [onFinished]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!running || !dialog) return;
    const previousFocus = document.activeElement;
    const body = document.body;
    const root = document.documentElement;
    const scrollX = window.scrollX, scrollY = window.scrollY;
    const previousBody = { position: body.style.position, top: body.style.top, left: body.style.left,
      width: body.style.width, overflow: body.style.overflow };
    const previousRootOverflow = root.style.overflow;
    Object.assign(body.style, { position: "fixed", top: `${-scrollY}px`, left: `${-scrollX}px`, width: "100%", overflow: "hidden" });
    root.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      Object.assign(body.style, previousBody);
      root.style.overflow = previousRootOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
      window.scrollTo(scrollX, scrollY);
    };
  }, [running]);

  const status = snapshot.paused ? "En pausa" : snapshot.phase === "resting" ? "Descanso" :
    config.mode === "continuous" ? `Restante: ${Math.ceil(snapshot.timeLeftMs / 1000)} s` :
      `Bloque ${snapshot.block}/${config.blocks} · Saltos ${snapshot.jumps}/${config.jumpsPerBlock}`;

  return <div className={styles.root} data-cells-game>
    <h2>Celdas</h2>
    <p className={styles.help}>Sigue el círculo con la mirada. Alterna los lados y cambia de celda en cada salto.</p>
    <CellsControls config={config} disabled={running} onChange={setConfig} />
    <div className={styles.preview}>
      <CellsBoard config={config} position={{ side: 0, index: 9 }} visible={false} />
    </div>
    <p className={styles.help} aria-live="polite">{!running && snapshot.phase === "finished"
      ? `Sesión completada · ${snapshot.totalJumps} saltos. Pulsa Arranque para repetir.`
      : "20 celdas por lado. Pulsa Arranque para entrenar a pantalla completa."}</p>
    {running && createPortal(<dialog ref={dialogRef} className={styles.fullscreen} aria-label="Entrenamiento de Celdas"
      onCancel={event => { event.preventDefault(); stop(); }}>
      <div className={styles.session}>
        <header className={styles.sessionHeader}>
          <h2>Celdas <span>{config.orientation === "horizontal" ? "Horizontal" : "Vertical"}</span></h2>
          <button type="button" onClick={stop} aria-label="Detener Celdas">Alto</button>
        </header>
        <p className={styles.status} data-cells-status>{status}</p>
        <CellsBoard config={config} position={snapshot.position}
          visible={snapshot.phase === "playing" && !snapshot.paused} resting={snapshot.phase === "resting"} />
      </div>
    </dialog>, document.body)}
  </div>;
}

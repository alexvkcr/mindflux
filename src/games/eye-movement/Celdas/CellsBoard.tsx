import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { CELL_COUNT, computeLayout, type Config, type Position } from "./engine";
import styles from "./Celdas.module.scss";

export function CellsBoard({ config, position, visible, resting = false }: {
  config: Config; position: Position; visible: boolean; resting?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const board = ref.current;
    if (!board) return;
    const measure = () => setSize({ width: board.clientWidth, height: board.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, []);
  const layout = computeLayout(Math.max(0, size.width - 16), Math.max(0, size.height - 16), config);
  const horizontal = config.orientation === "horizontal";
  const style = {
    "--cell-size": `${layout.cellSize}px`, "--separation": `${layout.separation}px`,
    "--circle-size": `${layout.circleSize}px`,
    "--circle-border": `${Math.min(4, layout.circleSize / 5)}px`,
    width: horizontal ? 2 * layout.cellSize + layout.separation : CELL_COUNT * layout.cellSize,
    height: horizontal ? CELL_COUNT * layout.cellSize : 2 * layout.cellSize + layout.separation,
  } as CSSProperties;
  return <div ref={ref} className={styles.surface} data-cells-board data-orientation={config.orientation}
    aria-label={horizontal ? "Dos columnas de veinte celdas" : "Dos filas de veinte celdas"}>
    <div className={`${styles.tracks} ${horizontal ? styles.horizontal : styles.vertical}`} style={style}>
      {[0, 1].map(side => <div key={side} className={styles.track}>
        {Array.from({ length: CELL_COUNT }, (_, index) => <div key={index} className={styles.cell}
          data-cell={`${side}-${index}`} aria-hidden="true">
          {visible && side === position.side && index === position.index && <span className={styles.circle} data-cells-target />}
        </div>)}
      </div>)}
    </div>
    {resting && <div className={styles.rest}>Descanso</div>}
  </div>;
}

import type { ReactNode } from "react";
import { EYE_MOVEMENT_MAX_LEVEL, getIntervalMs } from "../../utils/speed";
import { DURATION_OPTIONS, MAX_JUMP, REST_OPTIONS, TIME_OPTIONS, normalizeConfig, type Config } from "./engine";
import styles from "./Celdas.module.scss";

const integers = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, index) => min + index);
function Select({ label, value, onChange, children }: {
  label: string; value: string | number; onChange: (value: string) => void; children: ReactNode;
}) {
  return <label className={styles.control}><span>{label}</span>
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>{children}</select>
  </label>;
}
const options = (values: readonly number[], suffix = "") => values.map(value =>
  <option key={value} value={value}>{value}{suffix}</option>);

export function CellsControls({ config, disabled, onChange }: {
  config: Config; disabled: boolean; onChange: (next: Config) => void;
}) {
  const change = (patch: Partial<Config>) => onChange(normalizeConfig({ ...config, ...patch }));
  return <fieldset className={styles.settings} disabled={disabled}>
    <legend>Ajustes de Celdas</legend>
    <div className={styles.controlGrid}>
      <Select label="Orientación" value={config.orientation} onChange={value => change({ orientation: value as Config["orientation"] })}>
        <option value="horizontal">Horizontal · dos columnas</option><option value="vertical">Vertical · dos filas</option>
      </Select>
      <Select label="Distancia" value={config.distance} onChange={value => change({ distance: Number(value) })}>
        {options(integers(1, 9))}
      </Select>
      <Select label="Salto" value={config.jump} onChange={value => change({ jump: value === "random" ? "random" : Number(value) })}>
        {integers(1, MAX_JUMP).map(value => <option key={value} value={value}>{value} {value === 1 ? "posición" : "posiciones"}</option>)}
        <option value="random">Aleatorio</option>
      </Select>
      <Select label="Velocidad" value={config.speed} onChange={value => change({ speed: value === "random" ? "random" : Number(value) })}>
        {integers(1, EYE_MOVEMENT_MAX_LEVEL).map(level => <option key={level} value={level}>Nivel {level} · {getIntervalMs(level)} ms</option>)}
        <option value="random">Aleatoria</option>
      </Select>
      <Select label="Sesión" value={config.mode} onChange={value => change({ mode: value as Config["mode"] })}>
        <option value="continuous">Continua</option><option value="blocks">Por bloques</option>
      </Select>
      {config.mode === "continuous" && <Select label="Duración" value={config.durationSeconds} onChange={value => change({ durationSeconds: Number(value) })}>
        {options(DURATION_OPTIONS, " s")}
      </Select>}
    </div>
    {config.jump === "random" && <div className={styles.rangeGroup}>
      <span className={styles.groupLabel}>Rango de salto</span>
      <Select label="Salto mínimo" value={config.jumpMin} onChange={value => change({ jumpMin: Number(value) })}>
        {options(integers(0, config.jumpMax))}
      </Select>
      <Select label="Salto máximo" value={config.jumpMax} onChange={value => change({ jumpMax: Number(value) })}>
        {options(integers(config.jumpMin, MAX_JUMP))}
      </Select>
    </div>}
    {config.speed === "random" && <div className={styles.rangeGroup}>
      <span className={styles.groupLabel}>Tiempo entre saltos</span>
      <Select label="Tiempo mínimo" value={config.timeMin} onChange={value => change({ timeMin: Number(value) })}>
        {options(TIME_OPTIONS.filter(value => value <= config.timeMax), " ms")}
      </Select>
      <Select label="Tiempo máximo" value={config.timeMax} onChange={value => change({ timeMax: Number(value) })}>
        {options(TIME_OPTIONS.filter(value => value >= config.timeMin), " ms")}
      </Select>
      <button type="button" className={styles.reset} onClick={() => change({ timeMin: 150, timeMax: 700 })}>Restablecer 150–700 ms</button>
    </div>}
    {config.mode === "blocks" && <div className={styles.rangeGroup}>
      <span className={styles.groupLabel}>Bloques</span>
      <Select label="Saltos por bloque" value={config.jumpsPerBlock} onChange={value => change({ jumpsPerBlock: Number(value) })}>
        {options(integers(1, 6))}
      </Select>
      <Select label="Descanso entre bloques" value={config.restMs} onChange={value => change({ restMs: Number(value) })}>
        {REST_OPTIONS.map(value => <option key={value} value={value}>{(value / 1000).toLocaleString("es-ES")} s</option>)}
      </Select>
      <Select label="Número de bloques" value={config.blocks} onChange={value => change({ blocks: Number(value) })}>
        {options(integers(1, 20))}
      </Select>
    </div>}
  </fieldset>;
}

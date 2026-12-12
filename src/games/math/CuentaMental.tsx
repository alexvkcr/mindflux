import { MathSession } from "./components/MathSession";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./MathGame.module.scss";
import controlStyles from "../reaction/ReactionControls.module.scss";
import { BETWEEN_BLOCK_COUNTDOWN_SECONDS, BLOCK_SIZE_OPTIONS, START_COUNTDOWN_SECONDS, SPEED_LEVELS, levelToIntervalMs } from "./utils";
import { useRegisterControlsPortal } from "../../contexts/controlsPortal";
import { MathProgressBar } from "./components/MathProgressBar";
import { SignedIntegerInput } from "./components/SignedIntegerInput";
import { parseSignedInteger } from "./signedInteger";
import { Modal } from "../../components/ui/Modal";

interface MathGameProps {
  running: boolean;
  boardW: number;
  boardH: number;
  onTimeout: () => void;
  onRestart: () => void;
}

type Phase = "idle" | "countdown" | "show" | "answer" | "cooldown" | "ended";


export function CuentaMental({ running, onTimeout, onRestart }: MathGameProps) {
  const [blockSize, setBlockSize] = useState(BLOCK_SIZE_OPTIONS[1]);
  const [speedLevel, setSpeedLevel] = useState(5);
  const [phase, setPhase] = useState<Phase>("idle");
  const [currentValue, setCurrentValue] = useState<number | null>(null);
  const [valuesShown, setValuesShown] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [feedback, setFeedback] = useState<string>("");
  const [barKey, setBarKey] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [explanationOpen, setExplanationOpen] = useState(false);

  const accumulatorRef = useRef(0);
  const blockIndexRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const runningRef = useRef(false);
  const awaitingAnswerRef = useRef(false);
  const prevRunningRef = useRef(false);

  const registerControlsPortal = useRegisterControlsPortal();

  const intervalMs = useMemo(() => levelToIntervalMs(speedLevel), [speedLevel]);
  const controlsDisabled = running || phase === "countdown" || phase === "show" || phase === "answer" || phase === "cooldown";

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const resetState = useCallback(() => {
    clearTimers();
    setPhase("idle");
    setCurrentValue(null);
    setValuesShown(0);
    setInputValue("");
    setFeedback("");
    setCooldown(0);
    blockIndexRef.current = 0;
    awaitingAnswerRef.current = false;
  }, [clearTimers]);

  const scheduleTimeout = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay);
    timersRef.current.push(id);
  }, []);

  const startBlock = useCallback(() => {
    clearTimers();
    blockIndexRef.current = 0;
    setValuesShown(0);
    setPhase("show");
    setInputValue("");
    setFeedback("");
    awaitingAnswerRef.current = false;
    const playNext = () => {
      if (!runningRef.current || awaitingAnswerRef.current) {
        return;
      }
      if (blockIndexRef.current >= blockSize) {
        awaitingAnswerRef.current = true;
        setPhase("answer");
        setCurrentValue(null);
        return;
      }
      const choices = [-1, 0, 1] as const;
      const value = choices[Math.floor(Math.random() * choices.length)];
      accumulatorRef.current += value;
      blockIndexRef.current += 1;
      setValuesShown(blockIndexRef.current);
      setCurrentValue(value);
      setBarKey((prev) => prev + 1);
      scheduleTimeout(playNext, intervalMs);
    };
    playNext();
  }, [blockSize, intervalMs, scheduleTimeout, clearTimers]);

  const startBlockAfterCountdown = useCallback(
    (nextPhase: "countdown" | "cooldown", seconds: number) => {
      clearTimers();
      setPhase(nextPhase);
      setCurrentValue(null);
      setCooldown(seconds);

      let remaining = seconds;
      const tick = () => {
        if (!runningRef.current) {
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          setCooldown(0);
          startBlock();
          return;
        }
        setCooldown(remaining);
        scheduleTimeout(tick, 1000);
      };

      scheduleTimeout(tick, 1000);
    },
    [clearTimers, scheduleTimeout, startBlock]
  );

  const startGame = useCallback(() => {
    accumulatorRef.current = 0;
    setFeedback("");
    setInputValue("");
    setValuesShown(0);
    blockIndexRef.current = 0;
    awaitingAnswerRef.current = false;
    startBlockAfterCountdown("countdown", START_COUNTDOWN_SECONDS);
  }, [startBlockAfterCountdown]);

  const finishGame = useCallback(() => {
    clearTimers();
    setPhase("ended");
    setCurrentValue(null);
    onTimeout();
  }, [clearTimers, onTimeout]);

  useEffect(() => {
    runningRef.current = running;
    if (running && !prevRunningRef.current) {
      startGame();
    }
    if (!running && phase !== "ended") {
      resetState();
    }
    prevRunningRef.current = running;
  }, [phase, resetState, running, startGame]);

  useEffect(() => {
    registerControlsPortal(
      <div className={controlStyles.panel}>
        <label className={controlStyles.control}>
          <span className={controlStyles.label}>Longitud de bloque: {blockSize}</span>
          <select value={blockSize} disabled={controlsDisabled} onChange={(e) => setBlockSize(Number(e.target.value))}>
            {BLOCK_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} numeros
              </option>
            ))}
          </select>
        </label>
        <label className={controlStyles.control}>
          <span className={controlStyles.label}>Velocidad (ms): {intervalMs}</span>
          <select value={speedLevel} disabled={controlsDisabled} onChange={(e) => setSpeedLevel(Number(e.target.value))}>
            {SPEED_LEVELS.map((level) => (
              <option key={level} value={level}>
                Nivel {level}
              </option>
            ))}
          </select>
        </label>
      </div>
    );

    return () => {
      registerControlsPortal(null);
    };
  }, [blockSize, controlsDisabled, intervalMs, registerControlsPortal, speedLevel]);

  useEffect(() => () => {
    clearTimers();
    registerControlsPortal(null);
  }, [clearTimers, registerControlsPortal]);

  const handleGiveUp = () => {
    setFeedback(`La cuenta correcta era ${accumulatorRef.current}.`);
    finishGame();
  };

  const evaluateAnswer = (): number | null => {
    const guess = parseSignedInteger(inputValue);
    if (guess === null) {
      setFeedback("Introduce un numero valido para continuar.");
      return null;
    }
    const correct = accumulatorRef.current;
    const success = guess === correct;
    setFeedback(
      success
        ? `Correcto. Cuenta acumulada: ${correct}.`
        : `Incorrecto. Tu respuesta: ${guess}. Cuenta correcta: ${correct}.`
    );
    return guess;
  };

  const handleFinish = () => {
    const guess = evaluateAnswer();
    if (guess === null) {
      return;
    }
    finishGame();
  };

  const handleContinue = () => {
    const guess = evaluateAnswer();
    if (guess === null) {
      return;
    }
    startBlockAfterCountdown("cooldown", BETWEEN_BLOCK_COUNTDOWN_SECONDS);
  };

  const showProgressBar = phase === "show" && currentValue !== null;

  return (
    <MathSession title={"Cuenta mental 1-0-(-1)"} running={running} finished={phase === "ended"} onRestart={onRestart} onClose={() => { if (running) onTimeout(); else resetState(); }}>
      <div className={styles.topBar}>
        <div className={styles.badges}>
          <span className={styles.badge}>Bloque: {blockSize} numeros</span>
          <span className={styles.badge}>Intervalo: {intervalMs} ms</span>
          <span className={styles.badge}>Progreso: {valuesShown}/{blockSize}</span>
        </div>
        <button className={styles.explanationBtn} type="button" onClick={() => setExplanationOpen(true)}>
          Explicacion
        </button>
      </div>

      <p className={styles.instructions}>Suma mentalmente los valores -1, 0, 1. Tras cada bloque indica la cuenta acumulada.</p>

      <div className={styles.board}>
        {phase === "idle" && <p className={styles.helperText}>Pulsa "Arranque" para comenzar a contar.</p>}

        {phase === "countdown" && (
          <div className={styles.countdownPanel} aria-live="polite">
            <p className={styles.cooldown}>Comenzando en</p>
            <span className={styles.countdownNumber}>{cooldown}</span>
          </div>
        )}

        {phase === "show" && (
          <div>
            <div className={styles.numberDisplay} aria-live="polite">
              {currentValue !== null ? (currentValue > 0 ? `+${currentValue}` : currentValue) : ""}
            </div>
            <p className={styles.countInfo}>
              Numero {valuesShown} / {blockSize}
            </p>
            {showProgressBar && <MathProgressBar duration={intervalMs} runKey={barKey} />}
          </div>
        )}

        {phase === "answer" && (
          <div className={styles.inputRow}>
            <SignedIntegerInput
              value={inputValue}
              onChange={setInputValue}
              placeholder="Cuenta acumulada"
            />
            <div className={styles.responseButtons}>
              <button type="button" onClick={handleGiveUp}>No lo se</button>
              <button type="button" onClick={handleContinue}>Lo se y quiero continuar</button>
              <button type="button" onClick={handleFinish}>Lo se pero quiero terminar</button>
            </div>
          </div>
        )}

        {phase === "cooldown" && <p className={styles.cooldown}>Reanudando en {cooldown}...</p>}

        {feedback && <p className={styles.helperText}>{feedback}</p>}
      </div>

      <Modal open={explanationOpen} title="Cuenta Mental 1-0-(-1)" onClose={() => setExplanationOpen(false)}>
        <ul>
          <li>Apareceran numeros -1, 0 o 1. Lleva la cuenta mental de la suma acumulada.</li>
          <li>Cada bloque de {blockSize} apariciones te pedira ingresar tu resultado.</li>
          <li>Botones: "No lo se" muestra la respuesta y termina; "Lo se y quiero continuar" valida y sigue tras 5 segundos; "Lo se pero quiero terminar" valida y finaliza.</li>
          <li>Configura el tamano del bloque y la velocidad de aparicion antes de comenzar.</li>
        </ul>
      </Modal>
    </MathSession>
  );
}

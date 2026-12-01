import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useUiStore, type MimirMode } from '@/shared/store/uiStore'
import styles from './MimirHint.module.css'

const DISMISS_KEY     = 'mimir-hint-daily'
const MAX_DAILY_SHOWS = 3

interface DailyRecord { date: string; count: number }

function getDailyRecord(): DailyRecord {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return { date: '', count: 0 }
    const rec = JSON.parse(raw) as DailyRecord
    if (rec.date !== new Date().toDateString()) return { date: new Date().toDateString(), count: 0 }
    return rec
  } catch { return { date: new Date().toDateString(), count: 0 } }
}

function isDismissedToday(): boolean {
  return getDailyRecord().count >= MAX_DAILY_SHOWS
}

function markShownToday() {
  const rec = getDailyRecord()
  localStorage.setItem(DISMISS_KEY, JSON.stringify({ date: new Date().toDateString(), count: rec.count + 1 }))
}

function setDismissedToday() {
  localStorage.setItem(DISMISS_KEY, JSON.stringify({ date: new Date().toDateString(), count: MAX_DAILY_SHOWS }))
}

// ── Hints per mode ─────────────────────────────────────────────────────────

const HINTS: Record<MimirMode, string[]> = {
  wise: [
    'Криниця пам\'яті не переповнюється. Лише збагачується.',
    'Що не записане — те не сталось. Що записане — живе вічно.',
    'Дисципліна — це не обмеження. Це форма поваги до себе.',
    'Навіть найменший план краще за найбільший намір.',
    'Пам\'ять — єдине майно, яке не можна вкрасти.',
    'Найкращий момент почати — зараз. Другий найкращий — теж зараз.',
    'Кожен запис — нитка у тканині твоєї хроніки.',
  ],
  witty: [
    'Ти знову відклав це. Як передбачувано.',
    'Мімір пам\'ятає все. Навіть те, що ти забув записати.',
    'Незакриті задачі не зникають. Вони просто чекають.',
    'Вода не стає мудрішою від спостереження. Ти — теж.',
    'Один пожертвував оком заради мудрості. Ти — прокрастинацією?',
    'Локі теж думав, що встигне. Рагнарок не чекав.',
    'Три незакриті задачі. Мімір не здивований. Зовсім.',
  ],
  dark: [
    'Юггдрасіль росте незалежно від твоїх планів.',
    'Рагнарок неминучий. Записи залишаться.',
    'Один пожертвував оком. Знання завжди коштує.',
    'Норни плетуть долю. Ти — лише нитка.',
    'Час — єдиний ресурс, що не поновлюється.',
    'Вічність починається з цього моменту.',
    'Тіні Хель нагадують: кожен день — це шанс.',
  ],
}

function getDailyHint(hints: string[]): string {
  const day = new Date().toDateString()
  let hash = 0
  for (let i = 0; i < day.length; i++) hash = (hash * 31 + day.charCodeAt(i)) & 0xffffffff
  return hints[Math.abs(hash) % hints.length]
}

// ── Pose ───────────────────────────────────────────────────────────────────

export type MimirPose = 'idle' | 'writing' | 'thinking' | 'success' | 'skeptical' | 'pointing' | 'shrug' | 'excited' | 'alarmed' | 'sleeping' | 'celebrating'

const POSE_SRC: Record<MimirPose, string> = {
  idle:        '/mimir/mimir-idle.webp',
  writing:     '/mimir/mimir-writing.webp',
  thinking:    '/mimir/mimir-thinking.webp',
  success:     '/mimir/mimir-success.webp',
  skeptical:   '/mimir/mimir-skeptical.webp',
  pointing:    '/mimir/mimir-pointing.webp',
  shrug:       '/mimir/mimir-shrug.webp',
  excited:     '/mimir/mimir-excited.webp',
  alarmed:     '/mimir/mimir-alarmed.webp',
  sleeping:    '/mimir/mimir-sleeping.webp',
  celebrating: '/mimir/mimir-celebrating.webp',
}

const POSE_CLASS: Record<MimirPose, string> = {
  idle:        styles.poseIdle,
  writing:     styles.poseWriting,
  thinking:    styles.poseThinking,
  success:     styles.poseSuccess,
  skeptical:   styles.poseSkeptical,
  pointing:    styles.posePointing,
  shrug:       styles.poseShrug,
  excited:     styles.poseExcited,
  alarmed:     styles.poseAlarmed,
  sleeping:    styles.poseSleeping,
  celebrating: styles.poseCelebrating,
}

// ── Component ──────────────────────────────────────────────────────────────

/**
 * MimirHint
 * ---------
 * Маскот Мімір з підказкою дня. Три режими задаються в Профіль → Вигляд.
 * Підказка ротується щодня. Завжди рендериться абсолютно (не займає layout).
 *
 * @param pose        - яку позу показати (default: 'idle')
 * @param textKey     - override тексту замість щоденної підказки
 * @param onShown     - для oneTime записує показ, не закриваючи картку
 * @param onDiscussOverdue - відкриває розмову про прострочені задачі
 * @param onDismiss   - викликається після закриття; без onShown одноразові підказки також викликають його при показі
 * @param oneTime     - режим одноразового хінту: без sessionStorage, тільки локальний стан
 * @param showUpgrade - показати промпт "Оживити Міміра" (коли hint є статичним fallback)
 * @param portal      - рендер картки і backdrop напряму в document.body (для глобальних шарів)
 * @param autoHideMs  - ненав'язливий режим: без блокуючого backdrop, ховається сам через N мс,
 *                      при скролі або першому дотику будь-де (дотик проходить далі — швидка дія не губиться)
 */
interface MimirHintProps {
  pose?: MimirPose
  textKey?: string
  onShown?: () => void
  onDiscussOverdue?: () => void
  onDismiss?: () => void
  oneTime?: boolean
  showUpgrade?: boolean
  portal?: boolean
  autoHideMs?: number
}

const MimirHint: React.FC<MimirHintProps> = ({ pose = 'idle', textKey, onShown, onDiscussOverdue, onDismiss, oneTime = false, showUpgrade = false, portal = false, autoHideMs }) => {
  const navigate = useNavigate()
  const { mimirMode } = useUiStore()
  // oneTime хінти не залежать від денного лічильника — показуються завжди до dismiss
  const [dismissed, setDismissed] = useState(() => oneTime ? false : isDismissedToday())
  const [hiding, setHiding] = useState(false)
  // true якщо поточний показ — останній дозволений сьогодні
  const isLastShow = useState(() => !oneTime && getDailyRecord().count === MAX_DAILY_SHOWS - 1)[0]

  const onShownRef = useRef(onShown ?? onDismiss)
  onShownRef.current = onShown ?? onDismiss

  // Щоденний лічильник: рахуємо цей показ при монтуванні (не oneTime)
  useEffect(() => {
    if (!oneTime && !dismissed) markShownToday()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // For oneTime hints: mark as seen as soon as it's actually rendered on screen —
  // navigating away right after mount must not un-persist the "seen" state
  useEffect(() => {
    if (!oneTime) return
    onShownRef.current?.()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hint = useMemo(() => {
    if (textKey) return textKey
    return getDailyHint(HINTS[mimirMode])
  }, [mimirMode, textKey])

  const handleDismiss = useCallback(() => {
    if (hiding) return
    setHiding(true)
    setTimeout(() => {
      if (!oneTime) setDismissedToday()
      setDismissed(true)
      onDismiss?.()
    }, 320)
  }, [hiding, oneTime, onDismiss])

  const dismissRef = useRef(handleDismiss)
  useEffect(() => { dismissRef.current = handleDismiss }, [handleDismiss])

  // Non-blocking mode: hide on timeout, scroll or the first touch anywhere.
  // Listeners are passive and never stop propagation, so the touch still reaches its target.
  useEffect(() => {
    if (!autoHideMs || dismissed) return
    const hide = () => dismissRef.current()
    const timer = setTimeout(hide, autoHideMs)
    document.addEventListener('pointerdown', hide, { capture: true, passive: true })
    window.addEventListener('scroll', hide, { capture: true, passive: true })
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerdown', hide, { capture: true })
      window.removeEventListener('scroll', hide, { capture: true })
    }
  }, [autoHideMs, dismissed])

  if (dismissed) return null

  const card = (
    <div
      className={`${styles.root} ${portal ? styles.rootPortal : ''} ${hiding ? styles.rootHiding : ''}`}
      onClick={portal ? handleDismiss : undefined}
    >
      <div className={styles.row}>
        <img
          src={POSE_SRC[pose]}
          alt="Mimir"
          className={`${styles.avatar} ${POSE_CLASS[pose]}`}
          draggable={false}
        />
        {/* key forces re-mount → bubble entrance animation fires on mode change */}
        <div key={mimirMode} className={styles.bubble}>
          <p className={styles.text}>{isLastShow ? `${hint} Нагадую востаннє на сьогодні.` : hint}</p>
          <span className={styles.signature}>— Мімір</span>
          {onDiscussOverdue ? (
            <button type="button" className={styles.upgradeLink} onClick={event => {
              event.stopPropagation()
              handleDismiss()
              onDiscussOverdue()
            }}>
              Обговорити задачі
            </button>
          ) : showUpgrade ? (
            <button
              type="button"
              className={styles.upgradeLink}
              onClick={(e) => { e.stopPropagation(); navigate('/profile?tab=plan') }}
            >
              Мімір говорить з пам'яті — оживи його
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 5h6M5.5 2.5L8 5l-2.5 2.5"/></svg>
            </button>
          ) : (
            <span className={styles.dismissHint}>торкніться, щоб сховати</span>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {!autoHideMs && createPortal(
        <div
          className={`${styles.backdrop} ${hiding ? styles.rootHiding : ''}`}
          onClick={handleDismiss}
          aria-hidden="true"
        />,
        document.body
      )}
      {portal ? createPortal(card, document.body) : card}
    </>
  )
}

export default MimirHint

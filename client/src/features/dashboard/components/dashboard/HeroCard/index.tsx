import React, { useEffect, useRef, useState } from 'react'
import ProgressBar from '@/shared/components/ui/ProgressBar'
import { fmt } from '@/features/finance/utils/finance'
import styles from './HeroCard.module.css'

/**
 * HeroCard
 * --------
 * Фінансова картка Dashboard.
 *
 * З бюджетом:   full-width — баланс + progress bar + 3 стати (Сьогодні / Залишилось / % бюджету)
 * Без бюджету:  30/70 split — ліво: баланс + сьогодні, право: SVG area chart (7 днів)
 *
 * Props:
 * @prop {number}      balance            — чистий баланс (топап − витрати)
 * @prop {number}      dailyBudget        — денний бюджет (грн)
 * @prop {number}      todaySpent         — витрачено сьогодні (грн)
 * @prop {number[]}    sparklineData      — витрати за 7 днів (oldest→newest)
 * @prop {number|null} monthlyBudget      — місячний бюджет (null = не задано)
 * @prop {number}      thisMonthExpenses  — витрати за поточний календарний місяць
 * @prop {number}      upcomingTotal      — сума активних майбутніх регулярних платежів
 * @prop {number}      upcomingCount      — кількість таких платежів
 * @prop {() => void}  [onDetailsClick]   — клік на "детальніше" (у кутку картки)
 */
interface HeroCardProps {
  balance:           number
  dailyBudget:       number
  todaySpent:        number
  sparklineData?:    number[]
  monthlyBudget?:    number | null
  thisMonthExpenses: number
  upcomingTotal:     number
  upcomingCount:     number
  onDetailsClick?:   () => void
}

const DetailsLink: React.FC<{ onClick?: () => void }> = ({ onClick }) => (
  <button type="button" className={styles.detailsLink} onClick={onClick}>
    детальніше
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18l6-6-6-6"/>
    </svg>
  </button>
)

const DAYS_SHORT = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

function getSparkDaysShort(): string[] {
  const today = new Date()
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (6 - i))
    return DAYS_SHORT[d.getDay()]
  })
}

const W = 100
const H = 44
const PAD_X = 2
const PAD_Y = 4

function buildSparkPath(data: number[]): { line: string; area: string; pts: { x: number; y: number }[] } {
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => ({
    x: PAD_X + (i / (data.length - 1)) * (W - PAD_X * 2),
    y: H - PAD_Y - (v / max) * (H - PAD_Y * 2),
  }))
  let line = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 1; i < pts.length; i++) {
    const cpx = (pts[i - 1].x + pts[i].x) / 2
    line += ` C ${cpx} ${pts[i - 1].y} ${cpx} ${pts[i].y} ${pts[i].x} ${pts[i].y}`
  }
  const area = `${line} L ${pts[pts.length - 1].x} ${H} L ${pts[0].x} ${H} Z`
  return { line, area, pts }
}

const HeroCard: React.FC<HeroCardProps> = ({
  balance,
  dailyBudget,
  todaySpent,
  sparklineData,
  monthlyBudget,
  thisMonthExpenses,
  onDetailsClick,
}) => {
  const [displayed, setDisplayed] = useState(0)
  const hasAnimated = useRef(false)
  const rafRef      = useRef<number | undefined>(undefined)

  const lineRef = useRef<SVGPathElement>(null)
  const hasAnimatedChart = useRef(false)
  const [chartRevealed, setChartRevealed] = useState(false)
  const [dotVisible, setDotVisible] = useState(false)

  const chartData    = sparklineData && sparklineData.length === 7 ? sparklineData : Array(7).fill(0)
  const hasChartData = chartData.some(v => v > 0)
  const { line: sparkLine } = buildSparkPath(chartData)

  // ── Sparkline draw-on reveal (once per mount) ────────────────
  useEffect(() => {
    if (!hasChartData) return
    const path = lineRef.current
    if (!path) return

    if (hasAnimatedChart.current) {
      path.style.transition = 'none'
      path.style.strokeDashoffset = '0'
      setChartRevealed(true)
      setDotVisible(true)
      return
    }
    hasAnimatedChart.current = true

    const length = path.getTotalLength()
    const drawMs = 1000
    path.style.strokeDasharray = `${length}`
    path.style.strokeDashoffset = `${length}`
    path.style.transition = 'none'
    void path.getBoundingClientRect()

    const startTimer = setTimeout(() => {
      path.style.transition = `stroke-dashoffset ${drawMs}ms cubic-bezier(0.4, 0, 0.2, 1)`
      path.style.strokeDashoffset = '0'
      setChartRevealed(true)
    }, 150)
    const dotTimer = setTimeout(() => setDotVisible(true), 150 + drawMs)

    return () => { clearTimeout(startTimer); clearTimeout(dotTimer) }
  }, [hasChartData, sparkLine])

  useEffect(() => {
    let cancelled = false
    const animate = async () => {
      if (balance === 0) { if (!cancelled) setDisplayed(0); return }
      if (hasAnimated.current) { if (!cancelled) setDisplayed(balance); return }
      hasAnimated.current = true
      const startTime = Date.now()
      const duration  = 900
      const tick = () => {
        if (cancelled) return
        const progress = Math.min((Date.now() - startTime) / duration, 1)
        const eased    = 1 - Math.pow(1 - progress, 3)
        if (!cancelled) setDisplayed(Math.round(balance * eased))
        if (progress < 1) rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    animate()
    return () => {
      cancelled = true
      if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)
    }
  }, [balance])

  const hasBudget      = monthlyBudget != null && monthlyBudget > 0
  const budgetRemaining = hasBudget ? monthlyBudget! - thisMonthExpenses : 0
  const budgetProgress  = hasBudget ? Math.min(thisMonthExpenses / monthlyBudget!, 1) : 0
  const budgetOver      = hasBudget && thisMonthExpenses > monthlyBudget!
  const budgetPct       = Math.round(budgetProgress * 100)

  const todayOver = dailyBudget > 0 && todaySpent > dailyBudget
  const todayValue = dailyBudget > 0
    ? `${fmt(todaySpent)} / ${fmt(dailyBudget)}`
    : `${fmt(todaySpent)}`

  // ── З бюджетом: full-width layout ───────────────────────────
  if (hasBudget) {
    const stats = [
      { value: `${todayValue} ₴`, label: 'Сьогодні', over: todayOver },
      {
        value: budgetOver ? `−${fmt(Math.abs(budgetRemaining))} ₴` : `${fmt(budgetRemaining)} ₴`,
        label: budgetOver ? 'Перевищено' : 'Залишилось',
        over:  budgetOver,
      },
      { value: `${budgetPct}%`, label: 'Бюджету', over: budgetOver },
    ]

    return (
      <div className={styles.balanceCard}>
        <DetailsLink onClick={onDetailsClick} />
        <div className={styles.balanceTop}>
          <span className={styles.balanceAmount}>{fmt(displayed)}<span className={styles.balanceCurrency}>₴</span></span>
          <span className={styles.balanceSubLabel}>за цей місяць</span>
        </div>

        <div className={styles.budgetBar}>
          <div
            className={`${styles.budgetFill} ${budgetOver ? styles.budgetFillOver : ''}`}
            style={{ width: `${budgetProgress * 100}%` }}
          />
        </div>

        <div className={styles.statStrip}>
          {stats.map((s, i) => (
            <div key={i} className={styles.statItem}>
              <span className={`${styles.statValue} ${s.over ? styles.statValueOver : ''}`}>
                {s.value}
              </span>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ── Без бюджету: 30/70 split з area chart ───────────────────
  const dayLabels = getSparkDaysShort()
  const hasAnyData = hasChartData
  const { line, area, pts } = buildSparkPath(chartData)
  const lastPt = pts[6]

  return (
    <div className={styles.splitCard}>
      {/* Left — баланс + today chip */}
      <div className={styles.splitLeft}>
        <div className={styles.splitPair}>
          <span className={styles.splitTodayLabel}>баланс</span>
          <span className={styles.balanceAmount}>
            {fmt(displayed)}<span className={styles.balanceCurrency}> ₴</span>
          </span>
        </div>
        <div className={styles.splitPair}>
          <span className={styles.splitTodayLabel}>сьогодні</span>
          {dailyBudget > 0 ? (
            <>
              <span className={`${styles.splitTodayValue} ${todayOver ? styles.statValueOver : ''}`}>
                {todayOver ? `понад ${fmt(todaySpent - dailyBudget)} ₴` : `ще ${fmt(dailyBudget - todaySpent)} ₴`}
              </span>
              <div className={styles.splitTodayBar}>
                <ProgressBar value={todaySpent} max={dailyBudget} color={todayOver ? 'red' : 'green'} />
              </div>
              <span className={styles.splitTodayLimit}>{fmt(todaySpent)} з {fmt(dailyBudget)}</span>
            </>
          ) : (
            <>
              <span className={styles.splitTodayValue}>{fmt(todaySpent)} ₴</span>
              <span className={styles.splitTodayLimit}>витрачено</span>
            </>
          )}
        </div>
      </div>

      {/* Right — area chart */}
      <div className={styles.splitRight}>
        <DetailsLink onClick={onDetailsClick} />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className={`${styles.sparkSvg} ${chartRevealed ? styles.sparkRevealed : ''}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="var(--accent)" stopOpacity="0.55" />
              <stop offset="50%"  stopColor="var(--accent)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.04" />
            </linearGradient>
            <filter id="sparkGlow" x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="sparkWaveGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%"   stopColor="var(--accent)" stopOpacity="0" />
              <stop offset="50%"  stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Baseline */}
          <line x1={PAD_X} y1={H - PAD_Y} x2={W - PAD_X} y2={H - PAD_Y}
            stroke="var(--accent)" strokeOpacity="0.15" strokeWidth="0.5" />

          {/* Tick marks at each day position */}
          {pts.map((pt, i) => (
            <line key={i}
              x1={pt.x} y1={H - PAD_Y}
              x2={pt.x} y2={H - PAD_Y + 2.5}
              stroke="var(--accent)" strokeOpacity="0.3" strokeWidth="0.6" />
          ))}

          {hasAnyData && (
            <>
              <clipPath id="sparkAreaClip">
                <path d={area} />
              </clipPath>
              <path d={area} fill="url(#sparkGrad)" className={styles.sparkArea} />
              {/* Subtle shimmer sweeping through the fill — clipped to the
                  area's own shape, doesn't touch the data line/points */}
              <g clipPath="url(#sparkAreaClip)" className={`${styles.sparkWave} ${chartRevealed ? styles.sparkWaveOn : ''}`}>
                <rect className={styles.sparkWaveBand} y="0" width={W * 0.5} height={H} fill="url(#sparkWaveGrad)" />
              </g>
              <path ref={lineRef} d={line} fill="none" stroke="var(--accent)" strokeWidth="1.4"
                strokeLinecap="round" strokeLinejoin="round"
                filter="url(#sparkGlow)" />
              {/* "Today" dot — pops in (native r/opacity, not transform, to
                  avoid the iOS Safari overflow-clip escape noted above) only
                  after the line finishes drawing */}
              <circle cx={lastPt.x} cy={lastPt.y} r={dotVisible ? 3.5 : 0} fill="var(--accent)" fillOpacity="0.18"
                className={`${styles.sparkDotRing} ${dotVisible ? styles.sparkDotPulse : ''}`} />
              <circle cx={lastPt.x} cy={lastPt.y} r={dotVisible ? 2 : 0} fill="var(--accent)"
                className={styles.sparkDotCore} />
            </>
          )}
        </svg>

        {/* Day labels */}
        <div className={styles.sparkLabels}>
          {dayLabels.map((label, i) => (
            <span key={i} className={`${styles.sparkLabel} ${i === 6 ? styles.sparkLabelActive : ''}`}>
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default HeroCard

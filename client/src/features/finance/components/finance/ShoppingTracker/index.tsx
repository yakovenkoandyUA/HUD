import React, { useState, useEffect, useRef } from 'react'
import type { Transaction } from '@/shared/types'
import { useCategoryStore } from '@/features/finance/store/categoryStore'
import { fmt } from '../../../utils/finance'
import { INCOME_CATEGORIES } from '../../../constants'
import styles from './ShoppingTracker.module.css'

/**
 * ShoppingTracker
 * ---------------
 * SVG donut chart витрат по категоріях або поповнень по джерелах за місяць/тиждень.
 * Сегменти анімовані через strokeDasharray + staggered delay.
 * Перехід між періодами: fade-scale out → update → animate in.
 * Тап по бублику або кнопці біля заголовка перемикає Витрати ↔ Поповнення:
 * старий графік прокручується і зникає, новий докручується на місце й домальовується.
 *
 * Props:
 * @prop {Transaction[]} transactions — всі транзакції
 * @prop {boolean} [allowIncome] — дозволити перемикання на поповнення (default false; лише Sense — у Mono немає джерел)
 */
interface ShoppingTrackerProps {
  transactions: Transaction[]
  allowIncome?: boolean
}

type Period = 'month' | 'week'
type Mode = 'expense' | 'income'
type SwapKind = 'period' | 'mode'

const SWAP_OUT_MS = 220
const INCOME_META = new Map(INCOME_CATEGORIES.map(c => [c.id, c]))

const FlipIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M13.5 6.5A5.5 5.5 0 0 0 3.2 4.8M2.5 9.5a5.5 5.5 0 0 0 10.3 1.7"/>
    <path d="M3 2v3h3M13 14v-3h-3"/>
  </svg>
)

// ── Donut geometry ────────────────────────────────────────────────────────────
const CX = 80, CY = 80, R = 56, STROKE = 20
const C = 2 * Math.PI * R   // full circumference ≈ 351.86
const GAP_DEG = 0            // no gap between segments

// ── Category config ───────────────────────────────────────────────────────────
const CATEGORY_COLORS: Record<string, string> = {
  кава:             '#8B5E3C',
  продукти:         '#4A8B3C',
  таксі:            '#E67E22',
  метро:            '#3498DB',
  транспорт:        '#E67E22',
  'транспорт-інше': '#E67E22',
  фібі:             '#9B59B6',
  житло:            '#5B8DB8',
  підписки:         '#2980B9',
  розваги:          '#E74C3C',
  одяг:             '#1ABC9C',
  здоров:           '#27AE60',
  'здоров\'я':      '#27AE60',
  ресторани:        '#C0392B',
  їжа:              '#C0392B',
  спорт:            '#16A085',
  освіта:           '#8E44AD',
  техніка:          '#2C3E50',
  інше:             '#6c757d',
}

const FALLBACK_PALETTE = [
  '#E74C3C', '#9B59B6', '#2980B9', '#1ABC9C',
  '#F39C12', '#D35400', '#27AE60', '#8E44AD',
]

function getCategoryColor(cat: string, index: number): string {
  return CATEGORY_COLORS[cat] ?? FALLBACK_PALETTE[index % FALLBACK_PALETTE.length]
}

const CATEGORY_LABEL: Record<string, string> = {
  кава:             'Кава',
  продукти:         'Продукти',
  таксі:            'Таксі',
  метро:            'Метро',
  транспорт:        'Транспорт',
  'транспорт-інше': 'Транспорт',
  фібі:             'Фібі',
  житло:            'Житло',
  підписки:         'Підписки',
  розваги:          'Розваги',
  одяг:             'Одяг',
  здоров:           'Здоров\'я',
  'здоров\'я':      'Здоров\'я',
  ресторани:        'Ресторани',
  їжа:              'Їжа',
  спорт:            'Спорт',
  освіта:           'Освіта',
  техніка:          'Техніка',
  інше:             'Інше',
}

function getCategoryLabel(cat: string): string {
  return CATEGORY_LABEL[cat] ?? cat.charAt(0).toUpperCase() + cat.slice(1)
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface PeriodRange { start: string; end?: string }

function getPeriodRange(period: Period): PeriodRange {
  const d = new Date()
  if (period === 'month') {
    return { start: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
  }
  // Monday of current week (local date, no UTC shift)
  const day = d.getDay()
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day === 0 ? 6 : day - 1))
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)
  return { start: localIso(mon), end: localIso(sun) }
}

interface CatStat { category: string; total: number; count: number }

interface Segment extends CatStat {
  color: string
  startAngle: number   // degrees, after gap padding
  visLen: number       // visible arc length in SVG units
  delay: number        // stagger delay ms
}

// categories with savings semantics — excluded from spending chart
const SAVINGS_KEYS = ['заощадження', 'накопичення', 'savings', 'заощадження/накопичення']

function buildSegments(stats: CatStat[], grandTotal: number, colorFn: (cat: string, i: number) => string): Segment[] {
  const hasMany = stats.length > 1
  let cumAngle = 0
  return stats.map((s, i) => {
    const angle = (s.total / grandTotal) * 360
    const gapHalf = hasMany ? GAP_DEG / 2 : 0
    const visAngle = Math.max(0, angle - (hasMany ? GAP_DEG : 0))
    const visLen = (visAngle / 360) * C
    const startAngle = cumAngle + gapHalf
    cumAngle += angle
    return {
      ...s,
      color: colorFn(s.category, i),
      startAngle,
      visLen,
      delay: i * 75,
    }
  })
}

// ── Component ─────────────────────────────────────────────────────────────────
const ShoppingTracker: React.FC<ShoppingTrackerProps> = ({ transactions, allowIncome = false }) => {
  const [period, setPeriod] = useState<Period>(
    () => (localStorage.getItem('shopping-tracker-period') as Period | null) ?? 'month'
  )
  const [mode, setMode] = useState<Mode>('expense')
  const [animated, setAnimated] = useState(false)
  const [exiting, setExiting] = useState<SwapKind | null>(null)
  const timers = useRef<number[]>([])

  const { categories } = useCategoryStore()
  const [showAll, setShowAll] = useState(false)

  // Resolve color: categoryStore first, then hardcoded map, then fallback palette
  const resolveColor = (cat: string, i: number): string => {
    if (mode === 'income') return INCOME_META.get(cat)?.color ?? getCategoryColor(cat, i)
    const stored = categories.find(c => c.name.toLowerCase() === cat)
    if (stored?.color) return stored.color
    return getCategoryColor(cat, i)
  }

  // Resolve label: categoryStore first, then hardcoded map
  const resolveLabel = (cat: string): string => {
    if (mode === 'income') return INCOME_META.get(cat)?.label ?? getCategoryLabel(cat)
    const stored = categories.find(c => c.name.toLowerCase() === cat)
    if (stored?.name) return stored.name
    return getCategoryLabel(cat)
  }

  // Compute stats from current period
  const { start, end } = getPeriodRange(period)
  const txType = mode === 'expense' ? 'expense' : 'topup'
  const expenses = transactions.filter(t => {
    if (t.type !== txType) return false
    const dateStr = t.date.slice(0, 10)
    if (end) return dateStr >= start && dateStr <= end
    return dateStr.startsWith(start)
  })
  const grouped: Record<string, CatStat> = {}
  for (const t of expenses) {
    const cat = mode === 'income'
      ? (t.incomeCategory || 'інше')
      : (t.category ?? 'інше').toLowerCase().trim()
    // exclude savings categories from the spending chart
    if (mode === 'expense' && SAVINGS_KEYS.includes(cat)) continue
    if (!grouped[cat]) grouped[cat] = { category: cat, total: 0, count: 0 }
    grouped[cat].total += t.amount
    grouped[cat].count += 1
  }
  const allStats = Object.values(grouped).sort((a, b) => b.total - a.total)
  // donut cap: merge categories beyond 7 into 'інше'
  const DONUT_MAX = 7
  const LEGEND_DEFAULT = 4
  const stats: CatStat[] = allStats.length > DONUT_MAX
    ? (() => {
        const top = allStats.slice(0, DONUT_MAX)
        const rest = allStats.slice(DONUT_MAX)
        const restTotal = rest.reduce((s, c) => s + c.total, 0)
        const restCount = rest.reduce((s, c) => s + c.count, 0)
        const existingInше = top.find(c => c.category === 'інше')
        if (existingInше) {
          existingInше.total += restTotal
          existingInше.count += restCount
          return top
        }
        return [...top, { category: 'інше', total: restTotal, count: restCount }]
      })()
    : allStats
  const hiddenCount = stats.length - LEGEND_DEFAULT
  const grandTotal = stats.reduce((s, c) => s + c.total, 0)
  const segments = grandTotal > 0 ? buildSegments(stats, grandTotal, resolveColor) : []

  // Initial mount animation
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 60)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => () => { timers.current.forEach(id => window.clearTimeout(id)) }, [])

  // Swap: fade-scale (period) or spin (mode) out → update → animate in
  const runSwap = (kind: SwapKind, apply: () => void) => {
    if (exiting) return
    setExiting(kind)
    setAnimated(false)
    timers.current.push(
      window.setTimeout(() => {
        apply()
        setShowAll(false)
        setExiting(null)
      }, SWAP_OUT_MS),
      window.setTimeout(() => setAnimated(true), SWAP_OUT_MS + 70),
    )
  }

  const switchPeriod = (p: Period) => {
    if (p === period) return
    runSwap('period', () => {
      setPeriod(p)
      localStorage.setItem('shopping-tracker-period', p)
    })
  }

  const toggleMode = () => allowIncome && runSwap('mode', () => setMode(m => (m === 'expense' ? 'income' : 'expense')))

  const isEmpty = segments.length === 0

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        {allowIncome ? (
          <button
            type="button"
            className={styles.titleBtn}
            onClick={toggleMode}
            aria-label={mode === 'expense' ? 'Показати поповнення' : 'Показати витрати'}
          >
            <span key={mode} className={styles.title}>
              {mode === 'expense' ? 'Витрати по категоріях' : 'Джерела поповнень'}
            </span>
            <span className={styles.flipIcon}><FlipIcon /></span>
          </button>
        ) : (
          <span className={styles.title}>Витрати по категоріях</span>
        )}
        <div className={styles.toggle}>
          <button
            className={`${styles.toggleBtn} ${period === 'month' ? styles.toggleActive : ''}`}
            onClick={() => switchPeriod('month')}
          >Місяць</button>
          <button
            className={`${styles.toggleBtn} ${period === 'week' ? styles.toggleActive : ''}`}
            onClick={() => switchPeriod('week')}
          >Тиждень</button>
        </div>
      </div>

      {isEmpty ? (
        <p key={`e-${mode}`} className={`${styles.empty} ${exiting ? styles.fadeOut : ''}`}>
          {mode === 'expense' ? 'Витрат за цей період немає' : 'Поповнень за цей період немає'}
        </p>
      ) : (
        <div className={styles.body}>
          {/* ── Donut chart ── */}
          <button
            type="button"
            className={`${styles.chartWrap} ${exiting === 'period' ? styles.chartOutPeriod : ''} ${exiting === 'mode' ? styles.chartOutMode : ''}`}
            onClick={toggleMode}
            disabled={!allowIncome}
            aria-label={allowIncome ? (mode === 'expense' ? 'Показати поповнення' : 'Показати витрати') : undefined}
          >
            <svg
              key={mode}
              width={CX * 2}
              height={CY * 2}
              viewBox={`0 0 ${CX * 2} ${CY * 2}`}
              className={`${styles.svg} ${styles.svgSpinIn}`}
              overflow="visible"
            >
              <defs>
                {/* Drop shadow for segments group */}
                <filter id="donut-shadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow
                    dx="0" dy="3" stdDeviation="5"
                    floodColor="rgba(0,0,0,1)" floodOpacity="0.45"
                  />
                </filter>
              </defs>

              {/* 1. Outer depth shadow ring (wide, dark, slightly offset) */}
              <circle
                cx={CX} cy={CY + 3} r={R}
                fill="none"
                stroke="rgba(0,0,0,0.22)"
                strokeWidth={STROKE + 8}
              />

              {/* 2. Background ring */}
              <circle
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke="var(--surface2)"
                strokeWidth={STROKE}
              />

              {/* 3. Colored segments with drop-shadow filter */}
              <g filter="url(#donut-shadow)">
                {segments.map((seg) => (
                  <circle
                    key={seg.category}
                    cx={CX} cy={CY} r={R}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={STROKE}
                    strokeLinecap="butt"
                    strokeDasharray={
                      animated
                        ? `${seg.visLen.toFixed(2)} ${C.toFixed(2)}`
                        : `0 ${C.toFixed(2)}`
                    }
                    strokeDashoffset={0}
                    transform={`rotate(${seg.startAngle - 90} ${CX} ${CY})`}
                    style={{
                      transition: `stroke-dasharray 0.6s cubic-bezier(0.16, 1, 0.3, 1) ${seg.delay}ms`,
                    }}
                  />
                ))}
              </g>

              {/* 4. Divider lines between segments */}
              {segments.length > 1 && segments.map((seg, i) => {
                const rad = ((seg.startAngle - 90) * Math.PI) / 180
                const innerR = R - STROKE / 2
                const outerR = R + STROKE / 2 + 1
                return (
                  <line
                    key={`div-${i}`}
                    x1={(CX + innerR * Math.cos(rad)).toFixed(2)}
                    y1={(CY + innerR * Math.sin(rad)).toFixed(2)}
                    x2={(CX + outerR * Math.cos(rad)).toFixed(2)}
                    y2={(CY + outerR * Math.sin(rad)).toFixed(2)}
                    stroke="var(--bg2)"
                    strokeWidth={2.5}
                  />
                )
              })}

              {/* 5. Inner rim highlight (thin bright line on inner edge) */}
              <circle
                cx={CX} cy={CY} r={R - STROKE / 2 + 1}
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={2}
              />

              {/* 5. Top gloss highlight arc (light source from above) */}
              <circle
                cx={CX} cy={CY} r={R}
                fill="none"
                stroke="rgba(255,255,255,0.11)"
                strokeWidth={STROKE - 8}
                strokeLinecap="butt"
                strokeDasharray={`${(C * 0.32).toFixed(2)} ${(C * 0.68).toFixed(2)}`}
                strokeDashoffset={0}
                transform={`rotate(-90 ${CX} ${CY})`}
              />

              {/* Center: total amount */}
              <text
                x={CX} y={CY - 7}
                textAnchor="middle"
                dominantBaseline="middle"
                className={styles.centerAmt}
              >
                {fmt(grandTotal)}
              </text>
              <text
                x={CX} y={CY + 12}
                textAnchor="middle"
                dominantBaseline="middle"
                className={styles.centerLabel}
              >
                грн
              </text>
            </svg>
          </button>

          {/* ── Legend ── */}
          <div key={`l-${mode}-${period}`} className={`${styles.legendWrap} ${exiting ? styles.fadeOut : ''}`}>
            <ul className={styles.legend}>
              {(showAll ? segments : segments.slice(0, LEGEND_DEFAULT)).map((seg) => (
                <li key={seg.category} className={styles.legendRow}>
                  <span className={styles.legendDot} style={{ background: seg.color }} />
                  <span className={styles.legendName}>{resolveLabel(seg.category)}</span>
                  <span className={styles.legendAmt}>{fmt(seg.total)} ₴</span>
                </li>
              ))}
            </ul>
            {hiddenCount > 0 && (
              <button type="button" className={styles.showMoreBtn} onClick={() => setShowAll(v => !v)}>
                {showAll ? 'сховати' : `ще ${hiddenCount}`}
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ transform: showAll ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }}>
                  <path d="M2 3.5L5 6.5l3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ShoppingTracker

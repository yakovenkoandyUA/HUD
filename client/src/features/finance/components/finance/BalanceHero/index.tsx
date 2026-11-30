import React, { useEffect, useState } from 'react'
import ProgressBar from '@/shared/components/ui/ProgressBar'
import { fmt } from '../../../utils/finance'
import { useStreakStore } from '@/features/finance/store/streakStore'
import FinanceSettingsButton from '../FinanceSettingsButton'
import styles from './BalanceHero.module.css'

const LS_HINTED = 'balance-card-flip-hinted'

const FlipIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M13.5 6.5A5.5 5.5 0 0 0 3.2 4.8M2.5 9.5a5.5 5.5 0 0 0 10.3 1.7"/>
    <path d="M3 2v3h3M13 14v-3h-3"/>
  </svg>
)

/**
 * BalanceHero
 * ----------
 * Hero-картка фінансового екрану з тематичним фоном (`/balance-card/<theme>.webp`).
 * Лицьовий бік — баланс, прогрес дня, прогноз; тап перевертає картку (3D rotateY),
 * на звороті — статистика бюджетного періоду. При першому показі картка ледь
 * хитається, підказуючи що її можна перевернути.
 *
 * Props:
 * @prop {number}  balance      — поточний баланс (грн)
 * @prop {number}  dailyBudget  — розрахований денний ліміт
 * @prop {number}  monthSpent   — витрачено за бюджетний період
 * @prop {number}  totalTopup   — поповнення за бюджетний період
 * @prop {number}  avgPerDay    — середнє витрат на день
 * @prop {number}  daysLeft     — днів до наступного поповнення
 * @prop {number}  todaySpent   — витрачено сьогодні
 * @prop {number}  salaryForecast — прогнозований баланс на день зарплати (calcSalaryForecast), враховує підписки
 */
interface BalanceHeroProps {
  balance: number
  dailyBudget: number
  monthSpent: number
  totalTopup: number
  avgPerDay: number
  daysLeft: number
  todaySpent: number
  salaryForecast: number
}

const BalanceHero: React.FC<BalanceHeroProps> = ({
  balance,
  dailyBudget,
  monthSpent,
  totalTopup,
  avgPerDay,
  daysLeft,
  todaySpent,
  salaryForecast,
}) => {
  const { checkToday } = useStreakStore()
  // null — ще не перевертали (без анімації на першому рендері)
  const [side, setSide] = useState<'front' | 'back' | null>(null)
  const [hint, setHint] = useState(() => {
    try { return localStorage.getItem(LS_HINTED) !== '1' } catch { return false }
  })

  useEffect(() => {
    checkToday(todaySpent, dailyBudget)
  }, [todaySpent, dailyBudget, checkToday])

  const stopHint = () => {
    if (!hint) return
    setHint(false)
    try { localStorage.setItem(LS_HINTED, '1') } catch { /* storage unavailable */ }
  }

  const flip = () => {
    stopHint()
    setSide(s => (s === 'back' ? 'front' : 'back'))
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() }
  }

  const progressPct = dailyBudget > 0 ? Math.min(100, Math.round((todaySpent / dailyBudget) * 100)) : 0
  const progressColor: 'red' | 'green' = todaySpent > dailyBudget ? 'red' : 'green'
  const delta = dailyBudget - todaySpent
  const isBack = side === 'back'

  const innerCls = [
    styles.inner,
    side === 'back' ? styles.toBack : '',
    side === 'front' ? styles.toFront : '',
    hint && side === null ? styles.hint : '',
  ].join(' ')

  return (
    <div
      className={styles.card}
      role="button"
      tabIndex={0}
      aria-pressed={isBack}
      aria-label={isBack ? 'Показати баланс' : 'Показати деталі періоду'}
      onClick={flip}
      onKeyDown={handleKey}
    >
      <div className={innerCls} onAnimationEnd={e => { if (e.animationName.includes('wobble')) stopHint() }}>
        {/* ── Front ── */}
        <div className={`${styles.face} ${styles.front}`} aria-hidden={isBack}>
          <div className={styles.labelRow}>
            <span className={styles.label}>Баланс</span>
            <FinanceSettingsButton />
          </div>
          <div className={styles.balance}>
            {fmt(balance)}<span className={styles.currency}> ₴</span>
          </div>

          <div className={styles.progressWrap}>
            <ProgressBar value={progressPct} max={100} color={progressColor} />
            <div className={styles.todayLine}>
              <span className={styles.todaySpent}>{fmt(todaySpent)} ₴ сьогодні</span>
              <span className={`${styles.todayDelta} ${delta >= 0 ? styles.pos : styles.neg}`}>
                {delta >= 0 ? '+' : ''}{fmt(delta)} ₴
              </span>
            </div>
          </div>

          {daysLeft > 0 && avgPerDay > 0 && (
            <div className={styles.forecast}>
              {salaryForecast >= 0
                ? <>При такому темпі залишиться{' '}<span className={styles.pos}>~{fmt(salaryForecast)} ₴</span></>
                : <>При такому темпі не вистачить{' '}<span className={styles.neg}>~{fmt(Math.abs(salaryForecast))} ₴</span></>
              }
            </div>
          )}
          <span className={styles.flipCorner} aria-hidden="true"><FlipIcon /></span>
        </div>

        {/* ── Back ── */}
        <div className={`${styles.face} ${styles.back}`} aria-hidden={!isBack}>
          <div className={styles.labelRow}>
            <span className={styles.label}>Цей період</span>
          </div>
          <div className={styles.statsMain}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Поповнення</span>
              <span className={`${styles.statValueLg} ${styles.pos}`}>+{fmt(totalTopup)} ₴</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Витрати</span>
              <span className={`${styles.statValueLg} ${styles.neg}`}>−{fmt(monthSpent)} ₴</span>
            </div>
          </div>
          <div className={styles.statsSub}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Ср./день</span>
              <span className={`${styles.statValue} ${avgPerDay <= dailyBudget ? styles.neutral : styles.neg}`}>
                {fmt(avgPerDay)} ₴
              </span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Залишилось</span>
              <span className={styles.statValue}>{daysLeft} дн.</span>
            </div>
          </div>
          <span className={styles.flipCorner} aria-hidden="true"><FlipIcon /></span>
        </div>
      </div>
    </div>
  )
}

export default BalanceHero

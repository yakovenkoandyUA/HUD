import React, { useId } from 'react'
import styles from './BudgetChalice.module.css'

const BOWL = 'M4 3 H24 C24 12 20.5 18 14 19 C7.5 18 4 12 4 3 Z'
const BOWL_TOP = 3
const BOWL_BOTTOM = 19

/**
 * BudgetChalice
 * -------------
 * Келих денного бюджету: зранку повний, з кожною витратою рідина опускається.
 * Перевищення ліміту — келих порожній, контур червоний.
 *
 * Props:
 * @prop {number} spent — витрачено сьогодні (грн)
 * @prop {number} limit — денний ліміт (грн), > 0
 */
interface BudgetChaliceProps {
  spent: number
  limit: number
}

const BudgetChalice: React.FC<BudgetChaliceProps> = ({ spent, limit }) => {
  const clipId = useId()
  const over = spent > limit
  const remaining = limit > 0 ? Math.max(0, Math.min(1, 1 - spent / limit)) : 0
  // offset of the liquid surface from the bowl rim, in viewBox units
  const drop = (BOWL_BOTTOM - BOWL_TOP) * (1 - remaining)

  return (
    <svg
      className={`${styles.chalice} ${over ? styles.over : ''}`}
      width="28"
      height="36"
      viewBox="0 0 28 36"
      fill="none"
      role="img"
      aria-label={over ? 'Денний бюджет перевищено' : `Залишилось ${Math.round(remaining * 100)}% денного бюджету`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={BOWL} />
        </clipPath>
      </defs>

      {remaining > 0 && (
        <g clipPath={`url(#${clipId})`}>
          <g className={styles.liquid} style={{ transform: `translateY(${drop}px)` }}>
            <path
              className={styles.wave}
              d="M-28 4 Q-21 2 -14 4 T0 4 T14 4 T28 4 T42 4 V40 H-28 Z"
            />
          </g>
        </g>
      )}

      <path d={BOWL} className={styles.outline} />
      <path d="M14 19 V30 M8 33 C10 30.5 18 30.5 20 33 Z" className={styles.outline} />
    </svg>
  )
}

export default BudgetChalice

import React from 'react'
import { Link } from 'react-router-dom'
import styles from './FinanceSettingsButton.module.css'

/**
 * FinanceSettingsButton
 * ---------------------
 * Іконка-шестерня в куті hero-картки фінансів → /finance/settings (рахунки, бюджет, категорії, Monobank).
 * Зупиняє спливання кліку, щоб не перевертати картку балансу.
 */
const FinanceSettingsButton: React.FC = () => (
  <Link
    to="/finance/settings"
    state={{ from: '/finance' }}
    className={styles.btn}
    aria-label="Налаштування фінансів"
    onClick={e => e.stopPropagation()}
    onKeyDown={e => e.stopPropagation()}
  >
    <svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="9" r="2.2"/>
      <path d="M9 1v2M9 15v2M1 9h2M15 9h2M3.1 3.1l1.4 1.4M13.5 13.5l1.4 1.4M3.1 14.9l1.4-1.4M13.5 4.5l1.4-1.4"/>
      <circle cx="9" cy="9" r="5.5"/>
    </svg>
  </Link>
)

export default FinanceSettingsButton

import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import styles from './NavigationList.module.css'

interface NavigationItemBase {
  label: string
  description?: string
  badge?: string
}

type NavigationItem = NavigationItemBase & (
  | { to: string; onClick?: never }
  | { to?: never; onClick: () => void }
)

/** Група посилань або дій профілю з підписами та необов’язковим статусом. */
interface NavigationListProps {
  title: string
  items: NavigationItem[]
}

const NavigationList = ({ title, items }: NavigationListProps) => {
  const { pathname } = useLocation()
  const content = (item: NavigationItem): ReactNode => (
    <>
      <span className={styles.text}>
        <span className={styles.label}>{item.label}</span>
        {item.description && <span className={styles.description}>{item.description}</span>}
      </span>
      {item.badge && <span className={styles.badge}>{item.badge}</span>}
      <svg className={styles.chevron} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 3l4 4-4 4" />
      </svg>
    </>
  )

  return (
    <section className={styles.group}>
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.list}>
        {items.map(item => item.to !== undefined ? (
          <Link key={item.label} className={styles.row} to={item.to} state={{ from: pathname }}>{content(item)}</Link>
        ) : (
          <button key={item.label} type="button" className={styles.row} onClick={item.onClick}>{content(item)}</button>
        ))}
      </div>
    </section>
  )
}

export default NavigationList

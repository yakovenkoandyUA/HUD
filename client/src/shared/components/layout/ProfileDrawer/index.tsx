import React, { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useProfileStore } from '@/shared/store/profileStore'
import { useFamilyStore } from '@/shared/store/familyStore'
import { useUiStore } from '@/shared/store/uiStore'
import { useRuneScore } from '@/features/achievements/hooks/useAchievementProgress'
import { getLevel } from '@/features/achievements/levels'
import { getPlanDisplayName } from '@/shared/config/plans'
import type { PlanId } from '@/shared/config/plans'
import styles from './ProfileDrawer.module.css'

const icons = {
  spaces: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="1.5" y="1.5" width="6.5" height="6.5" rx="1.5"/><rect x="10" y="1.5" width="6.5" height="6.5" rx="1.5"/><rect x="1.5" y="10" width="6.5" height="6.5" rx="1.5"/><rect x="10" y="10" width="6.5" height="6.5" rx="1.5"/></svg>,
  family: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="6.5" cy="6" r="2.5"/><path d="M2 17c0-2.8 2-4.5 4.5-4.5S11 14.2 11 17"/><circle cx="13" cy="6.5" r="2"/><path d="M11.5 12.5c.4-.1.9-.2 1.5-.2 2 0 3.5 1.4 3.5 3.7"/></svg>,
  settings: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="9" r="2.2"/><path d="M9 1v2M9 15v2M1 9h2M15 9h2M3.1 3.1l1.4 1.4M13.5 13.5l1.4 1.4M3.1 14.9l1.4-1.4M13.5 4.5l1.4-1.4"/><circle cx="9" cy="9" r="5.5"/></svg>,
  appearance: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 1.5a7.5 7.5 0 1 0 0 15c1 0 1.6-.7 1.6-1.5 0-.4-.15-.76-.38-1.04-.22-.27-.37-.6-.37-.96 0-.76.62-1.38 1.4-1.38h1.75A3.5 3.5 0 0 0 16.5 8c0-3.5-3.4-6.5-7.5-6.5z"/><circle cx="5.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="5" r="1" fill="currentColor" stroke="none"/><circle cx="12.5" cy="7.5" r="1" fill="currentColor" stroke="none"/></svg>,
  modules: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="1.5" y="3" width="15" height="5" rx="2.5"/><circle cx="13.5" cy="5.5" r="1.3" fill="currentColor" stroke="none"/><rect x="1.5" y="10" width="15" height="5" rx="2.5"/><circle cx="4.5" cy="12.5" r="1.3"/></svg>,
  mimir: <svg width="18" height="18" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 1 L13 6 L7 11 L1 6 Z"/><line x1="3.5" y1="9.5" x2="3.5" y2="13"/><line x1="10.5" y1="9.5" x2="10.5" y2="13"/><circle cx="7" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>,
  help: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="9" r="7.5"/><path d="M6.9 6.8a2.1 2.1 0 0 1 4.1.7c0 1.4-2 1.9-2 3.1"/><circle cx="9" cy="13" r="0.6" fill="currentColor" stroke="none"/></svg>,
  admin: <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 1L2 5v4c0 4.2 3 7.7 7 9 4-1.3 7-4.8 7-9V5L9 1z"/></svg>,
}

/** Бічне меню профілю з тарифом, особистими розділами та службовими діями. */
interface ProfileDrawerProps {
  isOpen: boolean
  onClose: () => void
}

const ProfileDrawer: React.FC<ProfileDrawerProps> = ({ isOpen, onClose }) => {
  const { activeProfile, logout } = useProfileStore()
  const familyPending = useFamilyStore(state => state.pendingReceived.length)
  const updateAvailable = useUiStore(state => state.updateAvailable)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const level = getLevel(useRuneScore())
  const drawerRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => drawerRef.current?.querySelector<HTMLAnchorElement>('a')?.focus())
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [isOpen])

  if (!activeProfile) return null

  const isPro = Boolean(activeProfile.plan && activeProfile.plan !== 'free')
  const planLabel = getPlanDisplayName((activeProfile.plan ?? 'free') as PlanId)
  const handleLogout = () => {
    onClose()
    logout()
    navigate('/login', { replace: true })
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
    if (event.key !== 'Tab') return
    const elements = drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
    if (!elements?.length) return
    const first = elements[0]
    const last = elements[elements.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }

  return (
    <div className={`${styles.overlay} ${isOpen ? styles.overlayVisible : ''}`} onClick={onClose} aria-hidden={!isOpen} inert={!isOpen}>
      <div
        ref={drawerRef}
        className={`${styles.drawer} ${isOpen ? styles.drawerVisible : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Профіль і навігація"
        onClick={event => event.stopPropagation()}
        onKeyDown={handleKeyDown}
        onTouchStart={event => { startRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
        onTouchEnd={event => {
          const start = startRef.current
          startRef.current = null
          if (!start) return
          const deltaX = start.x - event.changedTouches[0].clientX
          const deltaY = Math.abs(start.y - event.changedTouches[0].clientY)
          if (deltaX > 60 && deltaX > deltaY) onClose()
        }}
      >
        <div className={styles.scrollArea}>
          <Link className={styles.header} to="/profile?tab=me" onClick={onClose}>
            {activeProfile.avatarUrl ? (
              <img src={activeProfile.avatarUrl} alt="" className={styles.avatar} style={{ borderColor: level.color }} />
            ) : (
              <span className={styles.avatarFallback} style={{ borderColor: level.color }}>{activeProfile.name[0]?.toUpperCase()}</span>
            )}
            <span className={styles.userInfo}>
              <span className={styles.userName}>{activeProfile.name}</span>
              <span className={styles.userHandle}>@{activeProfile.username}</span>
              <span className={styles.profileHint}>Мій профіль</span>
            </span>
            <span className={styles.chevron} aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3l4 4-4 4" /></svg></span>
          </Link>

          <Link className={styles.planCard} to="/profile?tab=plan" onClick={onClose}>
            <span className={styles.planInfo}><span className={styles.planTitle}>Мій тариф</span><span className={styles.planDescription}>Підписка та ліміти</span></span>
            <span className={`${styles.planBadge} ${isPro ? styles.planBadgePro : ''}`}>{planLabel}</span>
          </Link>

          <nav className={styles.nav} aria-label="Особисті розділи">
            <h2 className={styles.groupTitle}>Моє</h2>
            <DrawerItem icon={icons.spaces} label="Простори" to="/profile/spaces" active={pathname === '/profile/spaces' || pathname.startsWith('/spaces/')} onClick={onClose} />
            <DrawerItem icon={icons.family} label="Близькі" to="/profile/family" active={pathname === '/profile/family'} badge={familyPending || undefined} onClick={onClose} />
            <h2 className={styles.groupTitle}>Застосунок</h2>
            <DrawerItem icon={icons.appearance} label="Вигляд і навігація" to="/profile/settings/appearance" active={pathname === '/profile/settings/appearance'} onClick={onClose} />
            <DrawerItem icon={icons.modules} label="Активні розділи" to="/profile/settings/modules" active={pathname === '/profile/settings/modules'} onClick={onClose} />
            <DrawerItem icon={icons.mimir} label="Мімір" to="/profile/settings/mimir" active={pathname === '/profile/settings/mimir'} onClick={onClose} />
            <DrawerItem icon={icons.settings} label="Налаштування" to="/profile/settings" active={pathname.startsWith('/profile/settings') && !['/profile/settings/appearance', '/profile/settings/modules', '/profile/settings/mimir'].includes(pathname)} onClick={onClose} />
            <DrawerItem icon={icons.help} label="Допомога" to="/profile/help" active={pathname === '/profile/help' || pathname === '/profile/faq'} update={updateAvailable} onClick={onClose} />
          </nav>
        </div>
        <div className={styles.footer}>
          {activeProfile.role === 'admin' && (
            <DrawerItem icon={icons.admin} label="Адміністрування" to="/profile/admin" active={pathname === '/profile/admin'} onClick={onClose} />
          )}
          <button type="button" className={styles.logoutBtn} onClick={handleLogout}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.5 3h2a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-2" /><path d="M7 11l3-3-3-3M10 8H2.5" /></svg>
            Вийти
          </button>
        </div>
      </div>
    </div>
  )
}

/** Посилання меню з поточним розділом, кількістю запитів або індикатором оновлення. */
interface DrawerItemProps {
  icon: React.ReactNode
  label: string
  to: string
  active: boolean
  badge?: number
  update?: boolean
  onClick: () => void
}

const DrawerItem: React.FC<DrawerItemProps> = ({ icon, label, to, active, badge, update, onClick }) => {
  const { pathname } = useLocation()
  return (
  <Link className={`${styles.navItem} ${active ? styles.navItemActive : ''}`} to={to} state={{ from: pathname }} onClick={onClick} aria-current={active ? 'page' : undefined}>
    <span className={styles.navIcon} aria-hidden="true">{icon}</span>
    <span className={styles.navLabel}>{label}</span>
    {badge != null && <span className={styles.navBadge} aria-label={`${badge} нових запитів`}>{badge}</span>}
    {update && <span className={styles.updateDot} role="status" aria-label="Доступне оновлення" />}
    <svg className={styles.chevron} width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 3l4 4-4 4" /></svg>
  </Link>
  )
}

export default ProfileDrawer

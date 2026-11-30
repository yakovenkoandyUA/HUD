import React, { useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import styles from './ProfilePage.module.css'

/** Must match `.contentClosing` animation-duration in ProfilePage.module.css */
const CLOSE_ANIM_MS = 260

/**
 * ProfileSubPage
 * --------------
 * Thin layout wrapper for profile sub-screens (/profile/appearance, /system, etc.).
 * Reuses ProfilePage header styles: back button + title, no logout button.
 *
 * Props:
 * @prop {string}    title      — page title shown in header (uppercase)
 * @prop {string}    [backTo]   — батьківський розділ. «Назад» повертає в історію лише якщо прийшли
 *                                з нього або ззовні профілю (`location.state.from`), інакше — сюди
 * @prop {ReactNode} children   — page content
 * @prop {boolean}   [fullBleed]  — skip `.content` padding/gap so children can fill edge-to-edge
 *                                  (e.g. a full-height background photo like MeLevels). Also plays
 *                                  a scale/fade close animation before navigating back.
 * @prop {boolean}   [darkHeader] — force header to dark colors regardless of active app theme
 *                                  (for pages with a permanently dark atmospheric background)
 * @prop {boolean}   [mimir]      — transparent page + blurred header, so the Mimir page's own
 *                                  background shows through
 */
interface ProfileSubPageProps {
  title: string
  children: ReactNode
  backTo?: string
  fullBleed?: boolean
  darkHeader?: boolean
  mimir?: boolean
}

const ProfileSubPage: React.FC<ProfileSubPageProps> = ({ title, children, backTo, fullBleed, darkHeader, mimir }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [closing, setClosing] = useState(false)

  const goBack = () => {
    const from = (location.state as { from?: string } | null)?.from
    const canPop = window.history.state?.idx > 0
    if (!backTo) {
      if (canPop) navigate(-1)
      else navigate('/', { replace: true })
      return
    }
    if (canPop && from && (from === backTo || !from.startsWith('/profile'))) navigate(-1)
    else navigate(backTo, { replace: true })
  }

  const handleBack = () => {
    if (!fullBleed) {
      goBack()
      return
    }
    setClosing(true)
    setTimeout(goBack, CLOSE_ANIM_MS)
  }

  return (
    <div className={`${styles.page} ${mimir ? styles.pageMimir : ''}`}>
      <div className={`${styles.header} ${darkHeader ? styles.headerDark : ''} ${mimir ? styles.headerMimir : ''}`}>
        <button type="button" className={styles.backBtn} onClick={handleBack} aria-label="Назад">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M12.5 16L7 10l5.5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <span className={styles.headerTitle}>{title}</span>
        <span className={styles.headerSpacer} />
      </div>
      <div className={`${fullBleed ? styles.contentFullBleed : styles.content} ${closing ? styles.contentClosing : ''}`}>
        {children}
      </div>
    </div>
  )
}

export default ProfileSubPage

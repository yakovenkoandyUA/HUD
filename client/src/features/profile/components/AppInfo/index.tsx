import { useState } from 'react'
import { useUiStore } from '@/shared/store/uiStore'
import { usePwaInstall } from '@/shared/hooks/usePwaInstall'
import { clearApiCaches } from '@/shared/utils/appCache'
import { APP_VERSION } from '@/shared/constants/product'
import LegalDocModal from '@/shared/components/ui/LegalDocModal'
import styles from '../../ProfilePage.module.css'
import settingsStyles from '../../SettingsTab.module.css'
import aboutStyles from './AppInfo.module.css'

const LS_TERMS = 'mimir-terms-confirmed'
const LS_PRIVACY = 'mimir-privacy-confirmed'

/** Відомості про MIMIR, встановлення PWA, очищення кешу та юридичні документи. */
const AppInfo = () => {
  const { showToast } = useUiStore()
  const { isInstallable, isIOS, promptInstall } = usePwaInstall()
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  const [cacheCleared, setCacheCleared] = useState(false)
  const [legalOpen, setLegalOpen]               = useState<'terms' | 'privacy' | null>(null)
  const [termsConfirmed, setTermsConfirmed]     = useState(() => localStorage.getItem(LS_TERMS) === '1')
  const [privacyConfirmed, setPrivacyConfirmed] = useState(() => localStorage.getItem(LS_PRIVACY) === '1')

  const handleLegalConfirm = (type: 'terms' | 'privacy') => {
    if (type === 'terms') { localStorage.setItem(LS_TERMS, '1'); setTermsConfirmed(true) }
    else                  { localStorage.setItem(LS_PRIVACY, '1'); setPrivacyConfirmed(true) }
  }

  return (
    <div>
      <div className={aboutStyles.identity}>
        <span className={aboutStyles.name}>MIMIR</span>
        <span className={aboutStyles.tagline}>DRINK DEEP</span>
        <span className={aboutStyles.version}>Версія {APP_VERSION}</span>
      </div>
      <div className={styles.settingsCard}>
      <div className={styles.cardRow}>
        <div className={styles.pushInfo}>
          <span className={styles.cardRowLabel}>Очистити кеш</span>
          <span className={styles.pushSub}>API-відповіді, дані сесії</span>
        </div>
        <button
          type="button"
          className={`${styles.pinBtn} ${cacheCleared ? styles.pinBtnDone : ''}`}
          onClick={() => {
            clearApiCaches()
            setCacheCleared(true)
            showToast('Кеш очищено', 'success')
            setTimeout(() => setCacheCleared(false), 2000)
          }}
        >
          {cacheCleared ? 'ГОТОВО' : 'ОЧИСТИТИ'}
        </button>
      </div>

      {!isStandalone && (
        <>
          <div className={styles.cardDivider} />
          <div className={styles.cardRow}>
            <div className={styles.pushInfo}>
              <span className={styles.cardRowLabel}>Встановити додаток</span>
              <span className={styles.pushSub}>
                {isIOS
                  ? 'Safari → Share → «Додати на початковий екран»'
                  : isInstallable
                  ? 'Працює офлайн · Без браузера'
                  : 'Chrome → меню ⋮ → «Встановити додаток»'}
              </span>
            </div>
            {isInstallable && (
              <button type="button" className={styles.pinBtn} onClick={promptInstall}>
                ВСТАНОВИТИ
              </button>
            )}
          </div>
        </>
      )}
      </div>
      {/* ── Legal ── */}
      <section className={settingsStyles.section}>
        <div className={settingsStyles.sectionHead}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="1" width="12" height="14" rx="1.5"/><path d="M5 5h6M5 8h6M5 11h4"/>
          </svg>
          <h2 className={settingsStyles.sectionTitle}>Юридична інформація</h2>
        </div>
        <div className={settingsStyles.legalLinks}>
          <div className={settingsStyles.legalRow}>
            <button type="button" className={settingsStyles.legalLink} onClick={() => setLegalOpen('terms')}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 1.5h8M2 4.5h8M2 7.5h5"/>
              </svg>
              Умови користування
            </button>
            <button
              type="button"
              className={`${settingsStyles.legalCheck} ${termsConfirmed ? settingsStyles.legalCheckDone : ''}`}
              title={termsConfirmed ? 'Ознайомлений' : 'Прочитайте документ'}
              onClick={() => !termsConfirmed && setLegalOpen('terms')}
            >
              {termsConfirmed
                ? <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.5l3 3 6-6"/></svg>
                : <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="9" height="9" rx="2"/></svg>
              }
            </button>
          </div>
          <div className={settingsStyles.legalRow}>
            <button type="button" className={settingsStyles.legalLink} onClick={() => setLegalOpen('privacy')}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 1L2 3v3c0 2.5 1.8 4.7 4 5.4C8.2 10.7 10 8.5 10 6V3L6 1z"/>
              </svg>
              Політика конфіденційності
            </button>
            <button
              type="button"
              className={`${settingsStyles.legalCheck} ${privacyConfirmed ? settingsStyles.legalCheckDone : ''}`}
              title={privacyConfirmed ? 'Ознайомлений' : 'Прочитайте документ'}
              onClick={() => !privacyConfirmed && setLegalOpen('privacy')}
            >
              {privacyConfirmed
                ? <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.5l3 3 6-6"/></svg>
                : <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="9" height="9" rx="2"/></svg>
              }
            </button>
          </div>
        </div>
      </section>

      <LegalDocModal
        isOpen={legalOpen !== null}
        type={legalOpen ?? 'terms'}
        onClose={() => setLegalOpen(null)}
        onConfirm={() => { if (legalOpen) handleLegalConfirm(legalOpen) }}
      />

    </div>
  )
}

export default AppInfo

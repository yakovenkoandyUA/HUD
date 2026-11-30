import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import FeedbackSheet from '@/shared/components/ui/FeedbackSheet'
import PillSelector from '@/shared/components/ui/PillSelector'
import { useUiStore } from '@/shared/store/uiStore'
import { APP_VERSION } from '@/shared/data/changelog'
import { FAQ_GROUPS } from '../../data/faq'
import MeFaq from '../../MeFaq'
import ChangelogSheet from '../ChangelogSheet'
import styles from './HelpPage.module.css'

const ALL = 'all'
const TOPICS = [{ value: ALL, label: 'Усі' }, ...FAQ_GROUPS.map(g => ({ value: g.id, label: g.title }))]

/**
 * HelpPage
 * --------
 * Допомога (/profile/help): пошук і теми → питання-акордеони → підвал (версія, що нового,
 * про застосунок). Відгук — плаваюча кругла кнопка в правому нижньому куті (FeedbackSheet).
 */
const HelpPage = () => {
  const updateAvailable = useUiStore(state => state.updateAvailable)
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<string>(ALL)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [changelogOpen, setChangelogOpen] = useState(false)

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FAQ_GROUPS
      .filter(g => topic === ALL || g.id === topic)
      .map(g => ({
        ...g,
        items: q ? g.items.filter(i => i.q.toLowerCase().includes(q) || i.a.toLowerCase().includes(q)) : g.items,
      }))
      .filter(g => g.items.length > 0)
  }, [query, topic])

  const nothingFound = groups.length === 0

  return (
    <div className={styles.root}>
      <label className={styles.search}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5"/>
        </svg>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Пошук питань"
          value={query}
          onChange={e => setQuery(e.target.value)}
          aria-label="Пошук питань"
        />
      </label>

      <PillSelector options={TOPICS} value={topic} onChange={setTopic} />

      {nothingFound
        ? <p className={styles.empty}>Такого питання ще не ставили. Напиши нам — кнопка внизу праворуч.</p>
        : <MeFaq groups={groups} />}

      <button type="button" className={styles.fab} onClick={() => setFeedbackOpen(true)} aria-label="Написати відгук">
        <svg width="24" height="24" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 13a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9Z"/>
          <line x1="7" y1="8" x2="13" y2="8"/><line x1="7" y1="11" x2="10" y2="11"/>
        </svg>
      </button>

      <footer className={styles.footer}>
        <span className={styles.version}>MIMIR v{APP_VERSION}</span>
        <span className={styles.dot} aria-hidden="true">·</span>
        <button type="button" className={styles.footerLink} onClick={() => setChangelogOpen(true)}>
          Що нового
          {updateAvailable && <span className={styles.updateDot} role="status" aria-label="Є оновлення" />}
        </button>
        <span className={styles.dot} aria-hidden="true">·</span>
        <Link className={styles.footerLink} to="/profile/settings/about" state={{ from: '/profile/help' }}>Про застосунок</Link>
      </footer>

      <FeedbackSheet isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <ChangelogSheet isOpen={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  )
}

export default HelpPage

import React, { useState } from 'react'
import { FAQ_GROUPS } from './data/faq'
import type { FaqGroup } from './data/faq'
import styles from './MeFaq.module.css'

/**
 * MeFaq
 * -----
 * Список частих питань для HelpPage (/profile/help), згруповані за темами.
 * Кожне питання — акордеон; одночасно відкрите лише одне. Контент — `data/faq.ts`.
 * Вбудовується в HelpPage з уже відфільтрованими групами.
 *
 * Props:
 * @prop {FaqGroup[]} [groups] — групи для показу (default: усі FAQ_GROUPS)
 */
interface MeFaqProps {
  groups?: FaqGroup[]
}

const MeFaq: React.FC<MeFaqProps> = ({ groups = FAQ_GROUPS }) => {
  const [openKey, setOpenKey] = useState<string | null>(null)

  return (
    <div className={styles.root}>
      {groups.map(group => (
        <section key={group.id} className={styles.group}>
          <h2 className={styles.groupTitle}>{group.title}</h2>
          <div className={styles.card}>
            {group.items.map(item => {
              const key = `${group.id}-${item.q}`
              const open = openKey === key
              return (
                <div key={key} className={styles.item}>
                  <button
                    type="button"
                    className={styles.question}
                    aria-expanded={open}
                    onClick={() => setOpenKey(open ? null : key)}
                  >
                    <span>{item.q}</span>
                    <svg
                      className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
                      width="14" height="14" viewBox="0 0 14 14" fill="none"
                      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 5l4 4 4-4"/>
                    </svg>
                  </button>
                  <div className={`${styles.body} ${open ? styles.bodyOpen : ''}`}>
                    <p className={styles.answer}>{item.a}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

export default MeFaq

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProfileStore } from '@/shared/store/profileStore'
import { useUiStore } from '@/shared/store/uiStore'
import { authFetch } from '@/shared/services/api'
import settingsStyles from './SettingsTab.module.css'

/** Експорт особистих даних та видалення акаунту: Налаштування → Мої дані. */
const MeAccount: React.FC = () => {
  const navigate = useNavigate()
  const { logout } = useProfileStore()
  const { showToast } = useUiStore()

  const [exporting, setExporting]       = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting]         = useState(false)
  const [showDeleteZone, setShowDeleteZone] = useState(false)

  const handleExport = async () => {
    if (exporting) return
    let cancelled = false
    setExporting(true)
    try {
      const res = await authFetch('/api/user/export')
      if (!res.ok) throw new Error('Export failed')
      const blob = await res.blob()
      if (!cancelled) {
        const url = URL.createObjectURL(blob)
        const date = new Date().toISOString().slice(0, 10)
        const a = document.createElement('a')
        a.href = url
        a.download = `mimir-export-${date}.json`
        a.click()
        URL.revokeObjectURL(url)
        showToast('Дані успішно експортовано', 'success')
      }
    } catch {
      if (!cancelled) showToast('Помилка експорту. Спробуйте ще раз.', 'error')
    } finally {
      if (!cancelled) setExporting(false)
    }
    return () => { cancelled = true }
  }

  const handleDelete = async () => {
    if (deleteConfirm !== 'DELETE' || deleting) return
    let cancelled = false
    setDeleting(true)
    try {
      const res = await authFetch('/api/user/me', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'DELETE' }),
      })
      if (!res.ok) {
        const data = await res.json() as { error?: string }
        if (!cancelled) showToast(data.error ?? 'Помилка видалення', 'error')
        return
      }
      if (!cancelled) {
        showToast('Запит на видалення прийнято', 'info')
        logout()
        navigate('/login')
      }
    } catch {
      if (!cancelled) showToast("Помилка з'єднання. Спробуйте ще раз.", 'error')
    } finally {
      if (!cancelled) setDeleting(false)
    }
    return () => { cancelled = true }
  }

  return (
    <div>
      {/* ── Export ── */}
      <section className={settingsStyles.section}>
        <div className={settingsStyles.sectionHead}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2v9M5 8l3 3 3-3"/><path d="M2 13h12"/>
          </svg>
          <h2 className={settingsStyles.sectionTitle}>Експорт даних</h2>
        </div>
        <p className={settingsStyles.sectionDesc}>
          Завантажте всі ваші дані у форматі JSON — спогади, фінанси, рецепти, звички, нотатки та інше. Паролі і токени не включаються.
        </p>
        <button type="button" className={settingsStyles.exportBtn} onClick={handleExport} disabled={exporting}>
          {exporting ? (
            <span className={settingsStyles.spinner} />
          ) : (
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2v9M5 8l3 3 3-3"/><path d="M2 13h12"/>
            </svg>
          )}
          {exporting ? 'Підготовка...' : 'Завантажити мої дані (JSON)'}
        </button>
      </section>

      {/* ── Danger zone ── */}
      <section className={`${settingsStyles.section} ${settingsStyles.dangerSection}`}>
        <div className={settingsStyles.sectionHead}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2L1.5 13h13L8 2z"/><path d="M8 6.5v3"/><circle cx="8" cy="11" r="0.7" fill="currentColor" stroke="none"/>
          </svg>
          <h2 className={`${settingsStyles.sectionTitle} ${settingsStyles.dangerTitle}`}>Небезпечна зона</h2>
        </div>
        {!showDeleteZone ? (
          <button type="button" className={settingsStyles.dangerToggleBtn} onClick={() => setShowDeleteZone(true)}>
            Видалити акаунт
          </button>
        ) : (
          <div className={settingsStyles.deleteZone}>
            <p className={settingsStyles.deleteWarning}>
              Після підтвердження акаунт буде <strong>заблоковано</strong> і позначений для видалення. Дані зберігатимуться 30 днів, після чого будуть видалені <strong>безповоротно</strong>.
            </p>
            <p className={settingsStyles.deleteWarning}>
              Для підтвердження введіть <code className={settingsStyles.deleteCode}>DELETE</code> у поле нижче:
            </p>
            <input
              type="text"
              className={settingsStyles.deleteInput}
              placeholder="DELETE"
              value={deleteConfirm}
              onChange={e => setDeleteConfirm(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            <div className={settingsStyles.deleteActions}>
              <button
                type="button"
                className={settingsStyles.deleteCancelBtn}
                onClick={() => { setShowDeleteZone(false); setDeleteConfirm('') }}
              >
                Скасувати
              </button>
              <button
                type="button"
                className={settingsStyles.deleteConfirmBtn}
                onClick={handleDelete}
                disabled={deleteConfirm !== 'DELETE' || deleting}
              >
                {deleting ? 'Обробка...' : 'Видалити акаунт'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export default MeAccount

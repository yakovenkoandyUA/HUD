import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useSwipeToDismiss } from '@/shared/hooks/useSwipeToDismiss'
import { useModalHistory } from '@/shared/hooks/useModalHistory'
import { authFetch } from '@/shared/services/api'
import { useSprintStore } from '@/features/sprint/store/sprintStore'
import { useFamilyStore } from '@/shared/store/familyStore'
import { useSpacesStore } from '@/features/memories/store/spacesStore'
import { usePlan } from '@/shared/hooks/usePlan'
import { uploadToCloudinaryFull } from '@/shared/utils/uploadToCloudinary'
import { subscribeToPush } from '@/shared/utils/pushManager'
import { useUiStore } from '@/shared/store/uiStore'
import CustomDatePicker from '@/shared/components/ui/CustomDatePicker'
import Modal from '@/shared/components/ui/Modal'
import ProgressBar from '@/shared/components/ui/ProgressBar'
import PillSelector from '@/shared/components/ui/PillSelector'
import TimeWheelPicker from '@/shared/components/ui/TimeWheelPicker'
import ReminderFields, { type ReminderUnit } from '../ReminderFields'
import LabelPicker from '../LabelPicker'
import RepeatConfigScreen from '../RepeatConfigScreen'
import { isRecurring, calcStreak, calcRecord, calcMonthRate, buildMonthGrid } from '../../../utils/sprint'
import type { RepeatConfig, UnifiedTodo } from '@/shared/types'
import styles from './TaskDetailModal.module.css'

/**
 * TaskDetailModal
 * ---------------
 * Картка виконання: дата й нагадування, список справ, опис/фото та компактні деталі.
 * Повторювані звички зберігають календар і статистику.
 *
 * Props:
 * @prop {string | null}  taskId    — id задачі або null (modal закритий)
 * @prop {() => void}     onClose   — callback закриття
 */
interface TaskDetailModalProps {
  taskId: string | null
  onClose: () => void
}

const WEEK_DAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
const MONTHS_SHORT = ['січ.', 'лют.', 'бер.', 'квіт.', 'трав.', 'черв.', 'лип.', 'серп.', 'вер.', 'жовт.', 'лист.', 'груд.']
const DAY_SHORT    = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

function formatRepeatLabel(task: UnifiedTodo): string {
  if (task.repeat === 'daily')   return 'Щодня'
  if (task.repeat === 'weekly')  return 'Щотижня'
  if (task.repeat === 'monthly') return 'Щомісяця'
  if (task.repeat === 'yearly')  return 'Щороку'
  if (task.repeat === 'custom' && task.repeatConfig) {
    const { interval, unit, weekDays } = task.repeatConfig
    const UNITS: Record<RepeatConfig['unit'], [string, string]> = {
      day:   ['день', 'дні'],
      week:  ['тиждень', 'тижні'],
      month: ['місяць', 'місяці'],
      year:  ['рік', 'роки'],
    }
    const [sing, plur] = UNITS[unit]
    let label = interval === 1 ? `Кожен ${sing}` : `Кожні ${interval} ${plur}`
    if (unit === 'week' && weekDays && weekDays.length > 0) {
      label += ' — ' + [...weekDays].sort((a, b) => a - b).map(d => WEEK_DAY_LABELS[d]).join(', ')
    }
    return label
  }
  return 'Повтор'
}

function formatNextDue(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return `${DAY_SHORT[date.getDay()]} ${d} ${MONTHS_SHORT[m - 1]} ${y}`
}

function getInitialRepeatConfig(task: UnifiedTodo): RepeatConfig {
  if (task.repeatConfig) return task.repeatConfig
  const UNIT_MAP: Record<string, RepeatConfig['unit']> = {
    daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year',
  }
  return { interval: 1, unit: UNIT_MAP[task.repeat ?? 'weekly'] ?? 'week', endsType: 'never' }
}

function getDueDateColor(dateStr: string): string {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr); target.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
  if (diff < 0)  return 'var(--negative)'
  if (diff <= 1) return 'var(--gold)'
  return 'var(--text)'
}

function formatDueDateHuman(dateStr: string): string {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr); target.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
  if (diff === 0) return 'Сьогодні'
  if (diff === 1) return 'Завтра'
  if (diff === -1) return 'Вчора'
  return `${DAY_SHORT[target.getDay()]} ${target.getDate()} ${MONTHS_SHORT[target.getMonth()]}`
}

// ── Main component ───────────────────────────────────────────────────────────

function formatReminderLabel(reminder: { amount: number; unit: string }): string {
  const { amount, unit } = reminder
  if (unit === 'minutes') return `${amount} хв.`
  if (unit === 'hours')   return `${amount} год.`
  if (unit === 'days') {
    if (amount === 1) return '1 день'
    if (amount < 5)  return `${amount} дні`
    return `${amount} днів`
  }
  if (unit === 'weeks') {
    if (amount === 1) return '1 тиждень'
    if (amount < 5)  return `${amount} тижні`
    return `${amount} тижнів`
  }
  return String(amount)
}

const TaskDetailModal: React.FC<TaskDetailModalProps> = ({ taskId, onClose }) => {
  const { items, updateTask, toggleItem, addChecklistItem, toggleChecklistItem, removeChecklistItem, updateChecklist, setChecklistAssignee, addLabel, removeLabel, setReminder, pinItem, deleteItem } = useSprintStore()
  const { accepted, fetchFamily } = useFamilyStore()
  const { spaces, fetchSpaces } = useSpacesStore()
  const { limits } = usePlan()
  const maxImages = limits.maxTaskImages

  useEffect(() => {
    if (taskId && accepted.length === 0) fetchFamily()
    if (taskId && spaces.length === 0) fetchSpaces()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId])

  const [animatingIds, setAnimatingIds] = useState<Set<string>>(new Set())

  // Keep a snapshot so the task content stays visible during the close animation
  const liveTask = items.find(i => i.id === taskId) ?? null
  const lastTaskRef = useRef<UnifiedTodo | null>(null)
  // eslint-disable-next-line react-hooks/refs
  if (liveTask) lastTaskRef.current = liveTask
  // eslint-disable-next-line react-hooks/refs
  const task = liveTask ?? lastTaskRef.current

  const [mounted, setMounted]                 = useState(false)
  const [sheetVisible, setSheetVisible]       = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [checklistEditing, setChecklistEditing] = useState(false)
  const [descriptionOpen, setDescriptionOpen] = useState(false)
  const [labelPickerOpen, setLabelPickerOpen] = useState(false)
  const [showDatePicker, setShowDatePicker]   = useState(false)
  const [showRepeatConfig, setShowRepeatConfig] = useState(false)
  const [showNextDuePicker, setShowNextDuePicker] = useState(false)
  const [showReminderPicker, setShowReminderPicker] = useState(false)
  const [savingReminder, setSavingReminder] = useState(false)
  const [reminderError, setReminderError] = useState('')
  const [reminderAmount, setReminderAmount] = useState<number | ''>(1)
  const [reminderUnit, setReminderUnit] = useState<ReminderUnit>('days')
  const [showTimePicker, setShowTimePicker] = useState(false)
  const [deadlineError, setDeadlineError] = useState('')
  const [savingDeadline, setSavingDeadline] = useState(false)
  const [showConfirm, setShowConfirm]         = useState(false)
  const [animatingDone, setAnimatingDone]     = useState(false)
  const [localAssignedTo, setLocalAssignedTo] = useState<string[]>([])
  const assignDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isFirstAssignRender = useRef(true)

  const titleRef        = useRef<HTMLTextAreaElement>(null)
  const descRef         = useRef<HTMLTextAreaElement>(null)
  const checkInputRef   = useRef<HTMLInputElement>(null)
  const imageInputRef   = useRef<HTMLInputElement>(null)
  const [imageUploading, setImageUploading] = useState(false)

  const sheetRef   = useRef<HTMLDivElement>(null)
  const bodyRef    = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const dragClosing = useRef(false)
  const onCloseRef  = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  useModalHistory(onClose, !!taskId)
  useSwipeToDismiss(
    () => { dragClosing.current = true; onCloseRef.current() },
    { enabled: mounted && !!taskId && !showConfirm, bodyRef, overlayRef, sheetRef },
  )
  const confirmBackdropRef = useRef<HTMLDivElement | null>(null)
  const confirmSheetRef = useSwipeToDismiss(
    () => setShowConfirm(false),
    { enabled: showConfirm, overlayRef: confirmBackdropRef },
  )

  const [titleDraft, setTitleDraft]     = useState('')
  const [descDraft, setDescDraft]       = useState('')
  const [checkInput, setCheckInput]     = useState('')
  const [editingId, setEditingId]       = useState<string | null>(null)
  const [addingChildFor, setAddingChildFor] = useState<string | null>(null)
  const [childInput, setChildInput]     = useState('')

  const now = new Date()
  const [calYear, setCalYear]   = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1)

  const MONTH_NAMES = ['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','Серпень','Вересень','Жовтень','Листопад','Грудень']
  const DAY_LABELS  = ['Пн','Вт','Ср','Чт','Пт','Сб','Нд']

  function prevMonth() {
    if (calMonth === 1) { setCalYear(y => y - 1); setCalMonth(12) }
    else setCalMonth(m => m - 1)
  }
  function nextMonth() {
    const isCurrentMonth = calYear === now.getFullYear() && calMonth === now.getMonth() + 1
    if (isCurrentMonth) return
    if (calMonth === 12) { setCalYear(y => y + 1); setCalMonth(1) }
    else setCalMonth(m => m + 1)
  }


  useEffect(() => {
    let cancelled = false
    let raf: number | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    const syncVisibility = async () => {
      if (cancelled) return
      if (taskId) {
        setMounted(true)
        setLabelPickerOpen(false)
        setCheckInput('')
        setEditingId(null)
        setAddingChildFor(null)
        setScheduleOpen(false)
        setChecklistEditing(false)
        setDescriptionOpen(false)
        setShowDatePicker(false)
        setShowTimePicker(false)
        setShowRepeatConfig(false)
        setShowNextDuePicker(false)
        setShowReminderPicker(false)
        setShowConfirm(false)
        setAnimatingDone(false)
        setDeadlineError('')
        setReminderError('')
        raf = requestAnimationFrame(() => { if (!cancelled) setSheetVisible(true) })
      } else {
        setSheetVisible(false)
        if (!dragClosing.current) {
          if (sheetRef.current) { sheetRef.current.style.transform = ''; sheetRef.current.style.transition = '' }
          if (overlayRef.current) { overlayRef.current.style.opacity = ''; overlayRef.current.style.transition = '' }
        }
        dragClosing.current = false
        timer = setTimeout(() => { if (!cancelled) setMounted(false) }, 480)
      }
    }
    void syncVisibility()
    return () => {
      cancelled = true
      if (raf !== null) cancelAnimationFrame(raf)
      if (timer !== null) clearTimeout(timer)
    }
  }, [taskId])

  useEffect(() => {
    let cancelled = false
    const syncDrafts = async () => {
      if (!task || cancelled) return
      setTitleDraft(task.title)
      setDescDraft(task.description ?? '')
      isFirstAssignRender.current = true
      setLocalAssignedTo(task.assignedTo ?? [])
    }
    void syncDrafts()
    return () => { cancelled = true }
  }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce assignedTo PATCH — fires 800ms after last chip toggle
  useEffect(() => {
    if (isFirstAssignRender.current) { isFirstAssignRender.current = false; return }
    if (!task) return
    if (assignDebounceRef.current) clearTimeout(assignDebounceRef.current)
    assignDebounceRef.current = setTimeout(() => {
      updateTask(task.id, { assignedTo: localAssignedTo })
    }, 800)
    return () => { if (assignDebounceRef.current) clearTimeout(assignDebounceRef.current) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localAssignedTo])

  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = el.scrollHeight + 'px'
  }, [titleDraft])

  useEffect(() => {
    const el = descRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = el.scrollHeight + 'px'
  }, [descDraft, descriptionOpen])

  useEffect(() => {
    if (!taskId) return
    if (showDatePicker || showTimePicker || showReminderPicker || showRepeatConfig || showNextDuePicker) return
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (labelPickerOpen) setLabelPickerOpen(false)
      else onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [taskId, onClose, labelPickerOpen, showDatePicker, showTimePicker, showReminderPicker, showRepeatConfig, showNextDuePicker])

  const handleTitleBlur = useCallback(() => {
    if (!task || !titleDraft.trim()) return
    const trimmed = titleDraft.trim()
    if (trimmed === task.title) return
    updateTask(task.id, { title: trimmed })
  }, [task, titleDraft, updateTask])

  const handleDescBlur = useCallback(() => {
    if (!task) return
    if (descDraft === (task.description ?? '')) return
    updateTask(task.id, { description: descDraft })
  }, [task, descDraft, updateTask])

  const handleImageAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!task) return
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return
    e.target.value = ''
    const currentCount = task.imageUrls?.length ?? 0
    const slots = maxImages - currentCount
    const toUpload = files.slice(0, slots)
    setImageUploading(true)
    try {
      const results = await Promise.all(toUpload.map(f => uploadToCloudinaryFull(f, 'sprint')))
      const newUrls = [...(task.imageUrls ?? []), ...results.map(r => r.url)]
      const newIds  = [...(task.imagePublicIds ?? []), ...results.map(r => r.publicId)]
      updateTask(task.id, { imageUrls: newUrls, imagePublicIds: newIds })
    } catch {
      // toast shown by parent if needed
    } finally {
      setImageUploading(false)
    }
  }

  const handleImageRemove = (idx: number) => {
    if (!task) return
    const removedId = task.imagePublicIds?.[idx]
    const newUrls = (task.imageUrls ?? []).filter((_, i) => i !== idx)
    const newIds  = (task.imagePublicIds ?? []).filter((_, i) => i !== idx)
    updateTask(task.id, { imageUrls: newUrls, imagePublicIds: newIds })
    if (removedId) {
      authFetch('/api/sprint/images/rollback', {
        method: 'POST',
        body: JSON.stringify({ publicIds: [removedId] }),
      }).catch(() => {})
    }
  }

  const handleCheckboxClick = () => {
    if (task?.done) {
      toggleItem(task.id)
      return
    }
    setShowConfirm(true)
  }

  const handleConfirmDone = async () => {
    if (!task) return
    setShowConfirm(false)
    setAnimatingDone(true)
    await new Promise<void>(r => setTimeout(r, 600))
    toggleItem(task.id)
    onClose()
  }

  const handleAddChecklist = () => {
    if (!task || !checkInput.trim()) return
    addChecklistItem(task.id, checkInput.trim())
    setCheckInput('')
    checkInputRef.current?.focus()
  }

  const handleAddChild = (parentId: string) => {
    if (!task || !childInput.trim()) return
    addChecklistItem(task.id, childInput.trim(), parentId)
    setChildInput('')
    setAddingChildFor(null)
  }

  const cycleChecklistAssignee = (itemId: string, currentAssigneeId: string | null | undefined) => {
    if (!task) return
    const pool = accepted.filter(m => localAssignedTo.includes(m.id))
    if (pool.length === 0) return
    const idx = currentAssigneeId ? pool.findIndex(m => m.id === currentAssigneeId) : -1
    const next = idx + 1 >= pool.length ? null : pool[idx + 1].id
    setChecklistAssignee(task.id, itemId, next)
  }

  const saveDeadline = async (updates: Partial<Pick<UnifiedTodo, 'dueDate' | 'dueTime'>>) => {
    if (!task || savingDeadline) return
    setDeadlineError('')
    setSavingDeadline(true)
    const saved = await updateTask(task.id, updates)
    setSavingDeadline(false)
    if (!saved) setDeadlineError('Не вдалося зберегти дедлайн')
  }

  const handleTimeSave = (time: string) => {
    setShowTimePicker(false)
    void saveDeadline({ dueTime: time })
    void subscribeToPush().then(enabled => {
      if (!enabled) useUiStore.getState().showToast('Щоб отримувати пуші на цьому пристрої, перевір Налаштування → Місто та сповіщення', 'error')
    })
  }

  const handleRepeatSave = (config: RepeatConfig) => {
    if (!task) return
    updateTask(task.id, { repeat: 'custom', repeatConfig: { ...config, ...(task.repeatConfig?.logsWatering && { logsWatering: true }) } })
    setShowRepeatConfig(false)
  }

  const handleNextDueSave = (date: string) => {
    if (!task || !date) return
    updateTask(task.id, { nextDue: date })
    setShowNextDuePicker(false)
  }

  // eslint-disable-next-line react-hooks/refs
  if (!mounted || !task) return null

  const recurring  = isRecurring(task)
  const checklist      = task.checklist ?? []
  const hasChildren = (id: string) => checklist.some(c => c.parentId === id)
  // Depth-first order that keeps parent/children grouped together; within each
  // sibling group, done items sink to the bottom (same UX as before nesting).
  const checklistRows: Array<{ item: typeof checklist[number]; depth: number }> = []
  {
    const byParent = new Map<string, typeof checklist>()
    checklist.forEach(c => {
      const key = c.parentId ?? '__root__'
      byParent.set(key, [...(byParent.get(key) ?? []), c])
    })
    const sortSiblings = (arr: typeof checklist) => [...arr].sort((a, b) => {
      const aDone = a.done && !animatingIds.has(a.id)
      const bDone = b.done && !animatingIds.has(b.id)
      if (aDone === bDone) return 0
      return aDone ? 1 : -1
    })
    const walk = (parentKey: string, depth: number) => {
      sortSiblings(byParent.get(parentKey) ?? []).forEach(item => {
        checklistRows.push({ item, depth })
        if (depth < 2) walk(item.id, depth + 1)
      })
    }
    walk('__root__', 0)
  }
  const leafItems    = checklist.filter(c => !hasChildren(c.id))
  const checkDone    = leafItems.filter(c => c.done).length
  const checkPct     = leafItems.length > 0 ? Math.round((checkDone / leafItems.length) * 100) : 0
  const progressColor = checkPct === 100 ? 'var(--positive)' : 'var(--text2)'
  const shopping = task.type === 'shopping'
  const readOnly = Boolean(task.ownerName)
  const taskLabels   = task.labels ?? []
  const assigneePool = accepted.filter(m => localAssignedTo.includes(m.id))
  const selectedSpace = spaces.find(space => space.id === task.spaceId)
  const automaticReminder = !recurring && Boolean(task.dueDate && task.dueTime && task.automaticReminderSince && !task.reminder)
  const reminderShort = automaticReminder
    ? '30 хв'
    : task.reminder ? formatReminderLabel(task.reminder).replace(/\.$/, '') : undefined

  // The "add sub-item" input for `addingChildFor` renders after the LAST existing
  // child of that item (end of its subtree), not right under the item itself —
  // otherwise it appears above already-added siblings instead of below them.
  let addChildAfterIdx = -1
  let addChildDepth = 0
  if (addingChildFor) {
    const parentIdx = checklistRows.findIndex(r => r.item.id === addingChildFor)
    if (parentIdx !== -1) {
      const parentDepth = checklistRows[parentIdx].depth
      let j = parentIdx
      while (j + 1 < checklistRows.length && checklistRows[j + 1].depth > parentDepth) j++
      addChildAfterIdx = j
      addChildDepth = parentDepth + 1
    }
  }


  const saveEdit = (itemId: string, value: string) => {
    const trimmed = value.trim()
    setEditingId(null)
    const original = checklist.find(c => c.id === itemId)
    if (!trimmed || !original || trimmed === original.title) return
    const newList = checklist.map(c => c.id === itemId ? { ...c, title: trimmed } : c)
    updateChecklist(task.id, newList)
  }

  const handleCheckItemToggle = (itemId: string, currentlyDone: boolean) => {
    toggleChecklistItem(task!.id, itemId)
    if (!currentlyDone) {
      setAnimatingIds(prev => new Set(prev).add(itemId))
      setTimeout(() => {
        setAnimatingIds(prev => {
          const next = new Set(prev)
          next.delete(itemId)
          return next
        })
      }, 350)
    }
  }

  const openReminderPicker = () => {
    setReminderError('')
    setReminderAmount(task.reminder?.amount ?? 1)
    setReminderUnit((task.reminder?.unit as ReminderUnit | undefined) ?? 'days')
    setShowReminderPicker(true)
    void subscribeToPush().then(enabled => {
      if (!enabled) useUiStore.getState().showToast('Щоб отримувати пуші на цьому пристрої, перевір Налаштування → Місто та сповіщення', 'error')
    })
  }

  const saveReminder = async (reminder: UnifiedTodo['reminder']) => {
    setSavingReminder(true)
    setReminderError('')
    const saved = await setReminder(task.id, reminder)
    setSavingReminder(false)
    if (saved) setShowReminderPicker(false)
    else setReminderError('Не вдалося зберегти нагадування')
  }

  return (
    <>
      <div
        ref={overlayRef}
        className={`${styles.overlay} ${sheetVisible ? styles.overlayVisible : ''}`}
        onClick={onClose}
      >
        <div
          ref={sheetRef}
          className={`${styles.sheet} ${sheetVisible ? styles.sheetVisible : ''}`}
          onClick={e => e.stopPropagation()}
        >
          <div className={styles.handle} />

          {/* ── Header ── */}
          <div className={styles.header}>
            <button
              type="button"
              className={`${styles.headerCheck} ${task.done ? styles.headerCheckDone : ''}`}
              onClick={handleCheckboxClick}
              aria-label={task.done ? 'Позначити невиконаним' : 'Виконати'}
            >
              {task.done && (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M2 5l2.5 2.5 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </button>
            <textarea
              ref={titleRef}
              className={`${styles.titleEdit} ${task.done ? styles.titleDone : ''} ${animatingDone ? styles.titleStrike : ''}`}
              value={titleDraft}
              onChange={e => setTitleDraft(e.target.value)}
              onBlur={handleTitleBlur}
              enterKeyHint="done"
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); titleRef.current?.blur() } }}
              rows={1}
              aria-label={shopping ? 'Назва покупки' : 'Назва квесту'}
            />
            {task.recipeImageUrl && (
              <img src={task.recipeImageUrl} className={styles.headerRecipeImg} alt="" />
            )}
            {!isRecurring(task) && task.type !== 'shopping' && (
              <button
                type="button"
                className={`${styles.pinBtn} ${task.isPinned ? styles.pinBtnActive : ''}`}
                onClick={() => pinItem(task.id)}
                aria-label={task.isPinned ? 'Відкріпити' : 'Закріпити'}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill={task.isPinned ? 'var(--gold)' : 'none'} stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              </button>
            )}
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Закрити"><svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M2 2l9 9M11 2l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></button>
          </div>

          {/* ── Confirm close — bottom sheet inside the modal; backdrop swallows stray taps ── */}
          {showConfirm && (
            <div className={styles.confirmLayer}>
              <div ref={confirmBackdropRef} className={styles.confirmBackdrop} onClick={() => setShowConfirm(false)} />
              <div ref={confirmSheetRef} className={styles.confirmSheet} role="alertdialog" aria-labelledby="task-confirm-title">
                <div className={styles.confirmHandle} aria-hidden="true" />
                <p id="task-confirm-title" className={styles.confirmText}>{shopping ? 'Позначити покупку придбаною?' : 'Завершити квест?'}</p>
                <p className={styles.confirmTaskTitle}>{task.title}</p>
                <div className={styles.confirmActions}>
                  <button type="button" className={styles.confirmNo} onClick={() => setShowConfirm(false)}>Скасувати</button>
                  <button type="button" className={styles.confirmYes} onClick={handleConfirmDone}>{shopping ? 'Придбано' : 'Завершити'}</button>
                </div>
              </div>
            </div>
          )}

          {/* ── Label Picker — absolute overlay inside sheet ── */}
          {labelPickerOpen && (
            <div className={styles.labelPickerOverlay} onClick={() => setLabelPickerOpen(false)}>
              <div className={styles.labelPickerSheet} onClick={e => e.stopPropagation()}>
                <div className={styles.labelPickerHeader}>
                  <span>МІТКИ</span>
                  <button type="button" className={styles.closeBtn} onClick={() => setLabelPickerOpen(false)} aria-label="Закрити">
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                      <path d="M2 2l9 9M11 2l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
                    </svg>
                  </button>
                </div>
                <LabelPicker
                  noOverlay
                  selectedLabels={taskLabels}
                  onToggle={label => {
                    const isOn = taskLabels.some(l => l.id === label.id)
                    if (isOn) removeLabel(task.id, label.id)
                    else      addLabel(task.id, label)
                  }}
                  onClose={() => setLabelPickerOpen(false)}
                />
              </div>
            </div>
          )}

          {/* ── Scrollable body ── */}
          <div ref={bodyRef} className={styles.body}>

            {!recurring && (
              <div className={styles.scheduleCard}>
                <button type="button" className={styles.scheduleSummary} aria-expanded={scheduleOpen} aria-controls="task-schedule-editor" onClick={() => setScheduleOpen(open => !open)}>
                  <svg width="18" height="18" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.2" /><path d="M1 6h12M4 1v3M10 1v3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
                  <span className={styles.scheduleText}>
                    <span className={styles.scheduleDate} style={task.dueDate ? { color: getDueDateColor(task.dueDate) } : undefined}>
                      {task.dueDate ? formatDueDateHuman(task.dueDate) : 'Додати дату'}{task.dueTime && task.dueDate ? `, ${task.dueTime}` : ''}
                    </span>
                    {reminderShort && (
                      <span className={styles.reminderChip} aria-label={`Нагадування за ${reminderShort}`}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
                        {reminderShort}
                      </span>
                    )}
                  </span>
                  <svg className={`${styles.disclosureChevron} ${scheduleOpen ? styles.disclosureChevronOpen : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
                </button>
                <div id="task-schedule-editor" className={`${styles.scheduleEditor} ${scheduleOpen ? styles.scheduleEditorOpen : ''}`} inert={!scheduleOpen}>
                  <p className={styles.timezoneNote}>Дата й нагадування · час Києва</p>
                  <div className={styles.settingRow}>
                    <span>Дата</span>
                    <button type="button" className={styles.settingValue} disabled={readOnly || savingDeadline} onClick={() => setShowDatePicker(true)}>{task.dueDate ? formatDueDateHuman(task.dueDate) : 'Обрати дату'}</button>
                  </div>
                  <div className={styles.settingRow}>
                    <span>Час</span>
                    <button type="button" className={styles.settingValue} disabled={readOnly || !task.dueDate || savingDeadline} onClick={() => setShowTimePicker(true)}>{task.dueTime ?? 'Без часу'}</button>
                  </div>
                  <div className={styles.settingRow}>
                    <span>Нагадування</span>
                    {automaticReminder ? <span className={styles.automaticNote}>За 30 хв і вчасно</span> : (
                      <button type="button" className={styles.settingValue} disabled={readOnly || !task.dueDate || savingReminder} onClick={openReminderPicker}>{task.reminder ? `За ${formatReminderLabel(task.reminder)}` : 'Додати'}</button>
                    )}
                  </div>
                  {!readOnly && (
                    <div className={styles.scheduleActions}>
                      {task.dueTime && <button type="button" className={styles.removeAction} disabled={savingDeadline} onClick={() => { void saveDeadline({ dueTime: undefined }) }}><svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>Прибрати час</button>}
                      {task.dueDate && <button type="button" className={styles.removeAction} disabled={savingDeadline} onClick={() => { void saveDeadline({ dueDate: undefined, dueTime: undefined }) }}><svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>Прибрати дату</button>}
                      {!automaticReminder && task.reminder && <button type="button" className={styles.removeAction} disabled={savingReminder} onClick={() => { void saveReminder(undefined) }}><svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>Прибрати нагадування</button>}
                    </div>
                  )}
                </div>
                {deadlineError && <p className={styles.reminderError} role="alert">{deadlineError}</p>}
                {reminderError && !showReminderPicker && <p className={styles.reminderError} role="alert">{reminderError}</p>}
              </div>
            )}

            {recurring && task.nextDue && !readOnly && (
              <div className={styles.section}>
                <button type="button" className={styles.infoRow} disabled={savingReminder} onClick={openReminderPicker}>
                  <span className={styles.infoRowText}>{task.reminder ? `Нагадування за ${formatReminderLabel(task.reminder)}` : 'Додати нагадування'}</span>
                </button>
              </div>
            )}

            {recurring ? (
              <>
                {/* ── ПОВТОРЮВАНІСТЬ ── */}
                <div className={styles.section}>
                  <p className={styles.sectionLabel}>Повторюваність</p>
                  <button type="button" className={styles.infoRow} onClick={() => setShowRepeatConfig(true)}>
                    <span className={styles.infoRowText}>{formatRepeatLabel(task)}</span>
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className={styles.editIcon}>
                      <path d="M9.5 1.5l2 2L4 11H2v-2L9.5 1.5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                </div>

                {/* ── НАСТУПНЕ ВИКОНАННЯ ── */}
                <div className={styles.section}>
                  <p className={styles.sectionLabel}>Наступне виконання</p>
                  <button type="button" className={styles.infoRow} onClick={() => setShowNextDuePicker(true)}>
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={styles.infoRowIcon}>
                      <rect x="1" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.2"/>
                      <path d="M1 6h12" stroke="currentColor" strokeWidth="1.2"/>
                      <path d="M4 1v3M10 1v3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                    </svg>
                    <span className={styles.infoRowText}>
                      {task.nextDue ? formatNextDue(task.nextDue) : 'Не встановлено'}
                    </span>
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" className={styles.editIcon}>
                      <path d="M9.5 1.5l2 2L4 11H2v-2L9.5 1.5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                </div>

              </>
            ) : (
              <>
                {/* ── ЧЕК-ЛІСТ ── */}
                <div className={styles.section}>
                  <div className={styles.sectionHeaderRow}>
                    <p className={styles.sectionLabel}>{shopping ? 'Список покупок' : 'Підзадачі'}</p>
                    <div className={styles.sectionHeaderRight}>
                      {checklist.length > 0 && <button type="button" className={styles.textAction} aria-pressed={checklistEditing} onClick={() => { setChecklistEditing(editing => !editing); setEditingId(null); setAddingChildFor(null) }}>{checklistEditing ? 'Готово' : 'Редагувати'}</button>}
                      {leafItems.length > 0 && (
                        <span className={styles.checklistCounter} style={{ color: progressColor }}>
                          {checkDone} із {leafItems.length}
                        </span>
                      )}
                    </div>
                  </div>
                  {leafItems.length > 0 && <div className={styles.progressWrap}><ProgressBar value={checkDone} max={leafItems.length} color={checkPct === 100 ? 'green' : 'gold'} /></div>}
                  {checklist.length > 0 && (
                    <>
                      <div className={styles.checklistList}>
                        {checklistRows.map(({ item, depth }, idx) => {
                          const isEditing   = editingId === item.id
                          const isParent    = hasChildren(item.id)
                          const isDone      = item.done
                          const isAnimating = animatingIds.has(item.id)
                          const assignee    = item.assigneeId ? assigneePool.find(m => m.id === item.assigneeId) : undefined
                          return (
                            <React.Fragment key={item.id}>
                              <div
                                className={[
                                  styles.checkItem,
                                  isDone      ? styles.checkItemDone      : '',
                                  isAnimating ? styles.checkItemAnimating : '',
                                ].filter(Boolean).join(' ')}
                                style={depth > 0 ? { paddingLeft: depth * 18 } : undefined}
                              >
                                {/* Checkbox */}
                                <button
                                  type="button"
                                  className={[styles.checkbox, isDone ? styles.checkboxDone : '', isParent ? styles.checkboxAuto : ''].filter(Boolean).join(' ')}
                                  onClick={isParent ? undefined : () => handleCheckItemToggle(item.id, isDone)}
                                  aria-label={isParent ? 'Виконується автоматично' : (isDone ? 'Позначити невиконаним' : 'Виконати')}
                                >
                                  {isDone && (
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                      <polyline points="20 6 9 17 4 12"/>
                                    </svg>
                                  )}
                                </button>

                                {/* Text or inline edit */}
                                {isEditing ? (
                                  <input
                                    className={styles.checklistTextInput}
                                    defaultValue={item.title}
                                    autoFocus
                                    inputMode="text"
                                    enterKeyHint="done"
                                    onBlur={e  => saveEdit(item.id, e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter')  { e.preventDefault(); saveEdit(item.id, e.currentTarget.value) }
                                      if (e.key === 'Escape') setEditingId(null)
                                    }}
                                  />
                                ) : (
                                  <span
                                    className={[
                                      styles.checkItemText,
                                      isDone      ? styles.checkItemTextDone      : '',
                                      isAnimating ? styles.checkItemTextAnimating : '',
                                    ].filter(Boolean).join(' ')}
                                    role="button"
                                    aria-disabled={!checklistEditing && isParent}
                                    tabIndex={!checklistEditing && isParent ? -1 : 0}
                                    onClick={() => { if (checklistEditing) setEditingId(item.id); else if (!isParent) handleCheckItemToggle(item.id, isDone) }}
                                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (checklistEditing) setEditingId(item.id); else if (!isParent) handleCheckItemToggle(item.id, isDone) } }}
                                  >
                                    {item.title}
                                  </span>
                                )}

                                {/* Assignee badge — cycles through family members assigned to the quest */}
                                {assigneePool.length > 0 && (checklistEditing || assignee) && (
                                  <button
                                    type="button"
                                    className={`${styles.checkItemAssignee} ${assignee ? styles.checkItemAssigneeOn : ''}`}
                                    disabled={!checklistEditing}
                                    onClick={() => cycleChecklistAssignee(item.id, item.assigneeId)}
                                    aria-label={assignee ? `Для ${assignee.name}` : 'Не призначено — тапни щоб обрати'}
                                    title={assignee ? assignee.name : 'Не призначено'}
                                  >
                                    {assignee ? (
                                      assignee.avatarUrl
                                        ? <img src={assignee.avatarUrl} alt={assignee.name} className={styles.checkItemAssigneeImg} />
                                        : <span className={styles.checkItemAssigneeInitial}>{assignee.name.charAt(0).toUpperCase()}</span>
                                    ) : null}
                                  </button>
                                )}

                                {/* Add sub-item (max 3 levels) */}
                                {checklistEditing && depth < 2 && (
                                  <button
                                    type="button"
                                    className={`${styles.checkItemBtnAdd} ${addingChildFor === item.id ? styles.checkItemBtnAddActive : ''}`}
                                    onClick={() => { setChildInput(''); setAddingChildFor(addingChildFor === item.id ? null : item.id) }}
                                    aria-label="Додати підпункт"
                                  >
                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                                    </svg>
                                  </button>
                                )}

                                {/* Delete is only visible while editing. */}
                                {checklistEditing && <button
                                  type="button"
                                  className={styles.checkItemBtnDelete}
                                  onClick={() => removeChecklistItem(task.id, item.id)}
                                  aria-label={shopping ? 'Видалити товар' : 'Видалити підзадачу'}
                                >
                                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                                  </svg>
                                </button>}
                              </div>

                              {/* Add-child input floats to the end of this item's subtree, not right under it */}
                              {idx === addChildAfterIdx && addingChildFor && (
                                <div className={styles.checklistChildAdd} style={{ paddingLeft: addChildDepth * 18 }}>
                                  <input
                                    className={styles.checklistInput}
                                    inputMode="text"
                                    enterKeyHint="done"
                                    autoFocus
                                    value={childInput}
                                    onChange={e => setChildInput(e.target.value)}
                                    placeholder="Додати підпункт..."
                                    onKeyUp={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddChild(addingChildFor) } }}
                                    onBlur={() => { if (!childInput.trim()) setAddingChildFor(null) }}
                                  />
                                  <button
                                    type="button"
                                    className={styles.checklistAddBtn}
                                    onClick={() => handleAddChild(addingChildFor)}
                                    disabled={!childInput.trim()}
                                  >
                                    Додати
                                  </button>
                                </div>
                              )}
                            </React.Fragment>
                          )
                        })}
                      </div>
                    </>
                  )}
                  <div className={styles.checklistAdd}>
                    <input
                      ref={checkInputRef}
                      className={styles.checklistInput}
                      inputMode="text"
                      enterKeyHint="done"
                      value={checkInput}
                      onChange={e => setCheckInput(e.target.value)}
                      placeholder={shopping ? 'Додати товар...' : 'Додати підзадачу...'}
                      aria-label={shopping ? 'Новий товар' : 'Нова підзадача'}
                      onKeyUp={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddChecklist() } }}
                    />
                    <button
                      type="button"
                      className={styles.checklistAddBtn}
                      onClick={handleAddChecklist}
                      disabled={!checkInput.trim()}
                    >
                      Додати
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ── ЧАС ДОБИ (тільки для звичок) ── */}
            {recurring && (
              <div className={styles.section}>
                <p className={styles.sectionLabel}>Час доби</p>
                <div className={styles.timeOfDayRow}>
                  {(['morning', 'afternoon', 'evening'] as const).map(slot => {
                    const labels = { morning: '🌅 Ранок', afternoon: '☀️ День', evening: '🌙 Вечір' }
                    const active = task.timeOfDay === slot
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`${styles.timeOfDayBtn} ${active ? styles.timeOfDayBtnActive : ''}`}
                        onClick={() => updateTask(task.id, { timeOfDay: active ? null : slot })}
                      >
                        {labels[slot]}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* ── ЗВИЧКА: статистика + місячний календар ── */}
            {recurring && (() => {
              const streak    = calcStreak(task)
              const record    = calcRecord(task)
              const rate      = calcMonthRate(task)
              const monthGrid = buildMonthGrid(task, calYear, calMonth)
              const isCurrentMonth = calYear === new Date().getFullYear() && calMonth === new Date().getMonth() + 1
              return (
                <div className={styles.section}>
                  <p className={styles.sectionLabel}>Звичка</p>

                  <div className={styles.habitStats}>
                    <div className={styles.habitStat}>
                      <span className={styles.habitStatVal}>{streak}</span>
                      <span className={styles.habitStatLabel}>стрік</span>
                    </div>
                    <div className={styles.habitStatDivider} />
                    <div className={styles.habitStat}>
                      <span className={styles.habitStatVal}>{record}</span>
                      <span className={styles.habitStatLabel}>рекорд</span>
                    </div>
                    <div className={styles.habitStatDivider} />
                    <div className={styles.habitStat}>
                      <span className={styles.habitStatVal}>{rate}%</span>
                      <span className={styles.habitStatLabel}>за місяць</span>
                    </div>
                  </div>

                  <div className={styles.calNav}>
                    <button type="button" className={styles.calNavBtn} onClick={prevMonth}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                    </button>
                    <span className={styles.calNavLabel}>{MONTH_NAMES[calMonth - 1]} {calYear}</span>
                    <button type="button" className={`${styles.calNavBtn} ${isCurrentMonth ? styles.calNavBtnDisabled : ''}`} onClick={nextMonth} disabled={isCurrentMonth}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                  </div>

                  <div className={styles.calGrid}>
                    {DAY_LABELS.map(d => (
                      <div key={d} className={styles.calDayLabel}>{d}</div>
                    ))}
                    {monthGrid.flat().map((cell, i) => {
                      if (cell.empty) return <div key={i} className={styles.calCellEmpty} />
                      let cellClass = styles.calCell
                      if (cell.scheduled && !cell.future && cell.done) cellClass += ` ${styles.calCellDone}`
                      else if (cell.scheduled && !cell.future && !cell.done) cellClass += ` ${styles.calCellMissed}`
                      else if (cell.scheduled && cell.future) cellClass += ` ${styles.calCellUpcoming}`
                      if (cell.today) cellClass += ` ${styles.calCellToday}`
                      return (
                        <div key={cell.iso} className={cellClass}>
                          <span>{cell.day}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}

            <section className={styles.contentSection}>
              <div className={`${styles.descriptionBody} ${descDraft || descriptionOpen ? styles.descriptionBodyOpen : ''}`} inert={!descDraft && !descriptionOpen}>
                <p className={styles.sectionLabel}>Опис</p>
                <textarea ref={descRef} className={styles.descTextarea} value={descDraft} onChange={event => setDescDraft(event.target.value)} onBlur={handleDescBlur} placeholder="Що варто знати про цю справу?" aria-label="Опис" rows={2} />
              </div>
              {!recurring && (task.imageUrls?.length ?? 0) > 0 && (
                <div className={styles.attachments}>
                  <p className={styles.sectionLabel}>Фото</p>
                  <div className={styles.imageGrid}>
                    {(task.imageUrls ?? []).map((url, i) => (
                      <div key={i} className={styles.imageGridThumb}>
                        <img
                          src={url}
                          alt=""
                          onClick={() => window.open(url, '_blank')}
                        />
                        <button
                          type="button"
                          className={styles.imageGridRemove}
                          onClick={() => handleImageRemove(i)}
                          aria-label="Видалити"
                        >
                          <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                            <path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className={styles.contentActions}>
                {!descDraft && !descriptionOpen && <button type="button" className={styles.addAction} onClick={() => { setDescriptionOpen(true); requestAnimationFrame(() => descRef.current?.focus()) }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg>Додати опис</button>}
                {!recurring && (task.imageUrls?.length ?? 0) < maxImages && (
                  <button type="button" className={styles.addAction} disabled={imageUploading} onClick={() => imageInputRef.current?.click()}>
                    <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><rect x="0.5" y="1.5" width="11" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.2" /><circle cx="4" cy="5.5" r="1" stroke="currentColor" strokeWidth="1.2" /><path d="M0.5 8.5l3-3 2 2 2-2 4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {imageUploading ? 'Завантаження...' : 'Додати фото'}
                  </button>
                )}
              </div>
              <input ref={imageInputRef} type="file" accept="image/*" multiple className={styles.fileInput} onChange={handleImageAdd} />
            </section>

            <section className={styles.detailsSection}>
              {(!readOnly && (accepted.length > 0 || localAssignedTo.length > 0)) && (
                <div className={styles.metaRow}>
                  <span className={styles.metaLabel}>Виконавці</span>
                  <div className={styles.chipScroll}>
                    {accepted.map(member => {
                      const active = localAssignedTo.includes(member.id)
                      return (
                        <button
                          key={member.id}
                          type="button"
                          aria-pressed={active}
                          className={`${styles.metaChip} ${active ? styles.metaChipActive : ''}`}
                          onClick={() => setLocalAssignedTo(previous => active ? previous.filter(id => id !== member.id) : [...previous, member.id])}
                        >
                          {member.avatarUrl
                            ? <img src={member.avatarUrl} alt="" className={styles.memberAvatar} />
                            : <span className={styles.memberInitial} aria-hidden="true">{member.name.charAt(0).toUpperCase()}</span>}
                          {member.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Мітки</span>
                <div className={styles.chipScroll}>
                  {taskLabels.map(label => (
                    <button key={label.id} type="button" className={styles.metaChip} disabled={readOnly} onClick={() => setLabelPickerOpen(true)}>
                      <span className={styles.labelDot} style={{ background: label.color }} />{label.title || 'Без назви'}
                    </button>
                  ))}
                  {!readOnly && (
                    <button type="button" className={`${styles.metaChip} ${styles.metaChipAdd}`} aria-label="Додати мітку" onClick={() => setLabelPickerOpen(true)}>
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                      {taskLabels.length === 0 && 'Мітка'}
                    </button>
                  )}
                  {readOnly && taskLabels.length === 0 && <span className={styles.metaEmpty}>Без міток</span>}
                </div>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Простір</span>
                {readOnly ? <span className={styles.metaEmpty}>{selectedSpace?.name ?? 'Без простору'}</span> : (
                  <div className={styles.chipScroll}>
                  <PillSelector
                    options={[{ value: '', label: 'Без простору' }, ...spaces.filter(space => !space.archived || space.id === task.spaceId).map(space => ({ value: space.id, label: space.name }))]}
                    value={task.spaceId ?? ''}
                    onChange={value => { void updateTask(task.id, { spaceId: value || null }) }}
                  />
                  </div>
                )}
              </div>
            </section>

            {/* ── Footer ── */}
            {recurring && (
              <div className={styles.footerRow}>
                <button
                  type="button"
                  className={styles.deleteRoutineBtn}
                  onClick={() => { deleteItem(task.id); onClose() }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
                  </svg>
                  Видалити звичку
                </button>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* ── Date Picker for deadline (z-index 400) ── */}
      {showDatePicker && (
        <CustomDatePicker
          value={task.dueDate}
          onChange={date => { void saveDeadline({ dueDate: date || undefined, ...(date ? {} : { dueTime: undefined }) }) }}
          onClose={() => setShowDatePicker(false)}
        />
      )}

      {/* ── Time Picker for deadline (z-index 400) ── */}
      {showTimePicker && task && (
        <TimeWheelPicker
          value={task.dueTime ?? '09:00'}
          onSave={handleTimeSave}
          onClose={() => setShowTimePicker(false)}
        />
      )}

      {/* ── Repeat Config Screen (z-index 400) ── */}
      {showRepeatConfig && (
        <RepeatConfigScreen
          initial={getInitialRepeatConfig(task)}
          onSave={handleRepeatSave}
          onClose={() => setShowRepeatConfig(false)}
        />
      )}

      {/* ── Next Due Date Picker (z-index 400) ── */}
      {showNextDuePicker && (
        <CustomDatePicker
          value={task.nextDue}
          onChange={handleNextDueSave}
          onClose={() => setShowNextDuePicker(false)}
        />
      )}

      <div className={styles.editorLayer}>
        <Modal isOpen={showReminderPicker} onClose={() => setShowReminderPicker(false)} title="Нагадування" draggable>
          <p className={styles.timezoneNote}>До {recurring ? 'наступного виконання' : 'дедлайну'} · час Києва</p>
          <ReminderFields amount={reminderAmount} unit={reminderUnit} onAmountChange={setReminderAmount} onUnitChange={setReminderUnit} />
          {reminderError && <p className={styles.reminderError} role="alert">{reminderError}</p>}
          <button type="button" className={styles.reminderDoneBtn} disabled={savingReminder} onClick={() => { void saveReminder({ amount: Math.max(1, Math.min(999, Number(reminderAmount) || 1)), unit: reminderUnit }) }}>Зберегти нагадування</button>
        </Modal>
      </div>
    </>
  )
}

export default TaskDetailModal

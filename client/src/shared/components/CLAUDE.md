# Shared Components — MIMIR

> Компоненти в `shared/` використовуються у 3+ фічах. Нові компоненти сюди тільки якщо відповідають цьому критерію.

## UI компоненти (`shared/components/ui/`)

### Modal
Універсальна модалка з drag-to-dismiss.
```tsx
<Modal open={open} onClose={onClose} title="Заголовок" draggable>
  {children}
</Modal>
```
- `draggable` — вмикає drag handle зверху + swipe-down dismiss
- Використовує `useSwipeToDismiss` хук (damping 0.4, 120px cap, 0.18s overlay fade)
- **Не писати нову модалку з нуля** — тільки цей компонент

### PillSelector
Вибір між варіантами (pill-chips). Активний стан — outline (border + text акцент + легкий тінт), не суцільна заливка.
```tsx
<PillSelector
  options={[{ value: 'a', label: 'Варіант A', icon: <svg/> }]}
  value={selected}
  onChange={setSelected}
  columns={4}   // grid 4 колонки; без — flex-wrap
/>
```
**Не писати власні pill-кнопки** — тільки `PillSelector`

### CustomDatePicker
Кастомний вибір дати. **Ніколи** `input[type=date]` — тільки цей компонент.
```tsx
<CustomDatePicker value={date} onChange={setDate} label="Дата" />
```

### PriorityBadge
Пріоритет: ▲◆▽ + pill. Не emoji, не просто текст.
```tsx
<PriorityBadge priority="high" />  // ▲ HIGH
```

### ProgressBar
```tsx
<ProgressBar value={60} max={100} color="var(--accent)" />
```

### ImageUploadButton
Завантаження фото на Cloudinary.
```tsx
<ImageUploadButton onUpload={(url) => setPhotoUrl(url)} />
```
Разом з `uploadToCloudinary` з `@/shared/services/cloudinary`.

### Toast / useUiStore().showToast
```tsx
const { showToast } = useUiStore()
showToast('Збережено', 'success')   // 'success' | 'error' | 'info'
```
**Не створювати власні toast** — тільки через `showToast`.

### PaywallGate / UpgradePrompt
Feature gates для білінгу.
```tsx
// Wrapper — ховає children якщо фіча недоступна
<PaywallGate feature="aiChat">
  <AiButton />
</PaywallGate>

// Inline промпт (compact для маленьких місць)
<UpgradePrompt feature="advancedFinance" compact />
```
Пов'язані з `usePlan()` і `useCanUseFeature()` хуками з `client/src/config/plans.ts`.

### TimeWheelPicker
iOS-style scroll-колесо для вибору часу (HH:MM).
```tsx
<TimeWheelPicker value="09:00" onChange={setTime} />
```
Використовується в `DeadlineSheet` — не дублювати.

### DoodleIllustration
SVG ілюстрації досягнень. `variant` відповідає назві ачівки.
```tsx
<DoodleIllustration variant="first_memory" size={56} />
```

### MimirIcon / MimirFillIcon / MimirHint
Маскот MIMIR. `MimirHint` — контекстна підказка з позою і текстом.
```tsx
<MimirHint mode="wise" text="Криниця чекає..." />
```
Пов'язаний з `useMimirHint` / `useMimirAiHint` хуками.
Для одноразової картки `onShown` записує факт показу, а `onDismiss` за наявності `onShown` спрацьовує лише після закриття.
У пілотній репліці про прострочені задачі `onDiscussOverdue` відкриває наявний AI-чат із цією темою.
`autoHideMs` — ненав'язливий режим (Dashboard, 8с): без блокуючого backdrop, ховається сам, при скролі або першому дотику будь-де; дотик проходить до цілі.

### UnsplashPicker (`features/memories/components/memories/UnsplashPicker`)
Picker для обкладинок з Unsplash. Debounced пошук, 3×3 сітка, attribution overlay.
Використовується в `AddMemoryModal`, `EditMemoryModal`, `EditSpaceSheet`.
**Не в `shared/`** — живе в фічі `memories`, бо ще не досяг порогу 3+ фіч.

### AchievementUnlockedModal
Slide-down toast при розблокуванні ачівки (non-blocking, не fullscreen).

### VerificationBanner
Банер для незверифікованих email. Показується на всіх сторінках де є AppHeader.

### LegalDocModal
Рендерить Terms/Privacy документи в модальному вікні.

### RadarChart
Generic SVG radar/spider chart (`{ axes: {key,label}[], values: Record<string, number>, max?, size? }`). Без сторонньої бібліотеки — чистий SVG + trig. Використовується для будь-якого N-осьового 0..max профілю: флейвор напоїв (`drinks/types.ts` → `FLAVOR_AXES`), настрій фільмів/серіалів (`watchlist/utils/moodProfile.ts` → `MOOD_AXES`). Оцінки виставляються вручну — ряд pill-кнопок 1-5 на вісь (tap = встановити, повторний tap на активному значенні = скинути в 0), той самий патерн що й `AddDrinkSheet` слайдери.

### Інше (ui/, недокументовані детально)
`Button`, `Card`, `Input`, `Badge`, `ErrorBoundary`, `PinLock`, `PasswordToggleButton`, `ProfileEditModal`, `PwaInstallBanner`, `WeatherSplash`, `FeedbackSheet`, `FabHint`, `AutoUnlockWatcher`, `MimirAchievementLayer` (глобальний overlay для achievement-діалогів Міміра, монтується в `App.tsx`), `IngredientIcon`, `UnitPicker` (рецепти).

---

## Layout компоненти (`shared/components/layout/`)

### AppHeader
Верхній хедер: лого MIMIR, офлайн-індикатор (пульсуючий бейдж), кнопка AI-чату, аватар юзера.
- Офлайн-індикатор — пульсуючий бейдж при `navigator.onLine === false`
- AI-кнопка — PaywallGate для `aiChat` фічі + requireVerified
- PWA update — пульсуюча крапка на аватарі при `uiStore.updateAvailable`

**Примітка про `uiStore.mimirMode`:** Dashboard читає `mimirMode` з uiStore для вибору тексту діалогів Міміра (`getMimirText(key, mimirMode)`). Три режими: `'dark'|'witty'|'wise'`. Зберігається в `uiStore` (localStorage `hud-ui`).

### PWA update flow
`uiStore.updateAvailable` → бейдж «!» на аватарі (`AppHeader`) і крапка біля «Допомога» (`ProfileDrawer`) → на `/profile/help` над футером кнопка «Оновити застосунок» (`window.location.reload()`). Журналу змін (ChangelogSheet) більше немає. `APP_VERSION` — у `shared/constants/product.ts`.

### ProfileDrawer
Slide-in panel зліва, відкривається аватаром у `AppHeader`.
- Вгорі — «Мій профіль» (`/profile?tab=me`) та блок «Мій тариф» (`/profile?tab=plan`).
- Група «Моє»: «Простори» (`/profile/spaces`), «Близькі» (`/profile/family`, badge запитів).
- Група «Застосунок»: «Налаштування» (`/profile/settings`), «Допомога» (`/profile/help`, індикатор `updateAvailable`).
- Унизу — «Адміністрування» тільки для admin та «Вийти».
- Посилання мають стан `aria-current`; панель прокручується, блокує фонове прокручування, утримує фокус і закривається Escape або горизонтальним свайпом.
- `onFeedback` прибрано: `FeedbackSheet` належить `features/profile/components/HelpPage`.

### Profile navigation (`features/profile/components/`)
- `NavigationList` — група посилань/дій із підписами й опціональним badge.
- `SettingsHome` — групи налаштувань із переходами до `/profile/settings/*`.
- `HelpPage` — FAQ, відгук, кнопка «Оновити застосунок» (при `updateAvailable`) і відомості про застосунок.
- `AppInfo` — версія, PWA install, кеш, юридичні документи з попередніми ключами підтвердження.
- `MeModules` — тільки медіа/спорт; `SpacesTab` відкривається окремо. `MeSystem` — місто/сповіщення; `MeSecurity` — окрема сторінка; `MeAccount` — експорт і видалення акаунту.
- `WalletTab` відкривається на `/finance/settings`; старі адреси профілю збережено як redirect. `ProfileSubPage.backTo` — батьківський маршрут для прямого входу без історії.

### Sprint calendar (`features/sprint/components/sprint/`)
- `WeekHeader` містить тижневу смужку та розгорнуту місячну сітку з компактною адаптивною рамкою.
- `CalendarBackdrop` — піксельний ландшафт у палітрі активної `uiStore.theme`; нових stores або persist-полів немає.
- П’ять оновлених тем використовують `public/calendar/themes-pixel.webp` (~121 KB); PIXEL — оригінальний `public/calendar/themes.webp`. Обидва атласи 1536×1024, з однаковими координатами `FRAMES`, без назв і проміжків вихідної дошки.
- Дев’ять SVG-вікон відокремлюють кути, нижній пейзаж і спокійну середину; `image-rendering: pixelated` застосовано для всіх тем. Декор має `aria-hidden` і `pointer-events: none`, дати й кнопки залишаються живими елементами поверх.

### BottomNav
Нижня навігація. 3 стилі через `uiStore.navStyle`:
- **classic** — повна панель з підписами під всіма іконками
- **pill** — плаваюча, label тільки для активного item (розширюється в mini-pill)
- **hub** — плаваюча + центральна руна Ансуз → радіальне меню решти розділів

На `/profile` нижня навігація прихована (профіль — проста сторінка; решта розділів — в `ProfileDrawer`).

---

## Shared Hooks (`shared/hooks/`)

| Хук | Призначення |
|-----|-------------|
| `useSwipeToDismiss(onClose, options)` | Bottom sheets — ОБОВ'ЯЗКОВО для всіх шитів, не писати власні touch listeners |
| `useModalHistory()` | Back button behavior для модалок |
| `useImageUpload()` | Upload flow + Cloudinary URL |
| `usePlan()` | Поточний план юзера (`free\|personal\|couple\|family`) |
| `usePwaInstall()` | PWA install prompt |
| `usePushSubscription()` | Синхронізація Web Push підписки пристрою після входу, ручне ввімкнення й вимкнення, тест на поточному пристрої |

`features/spaces/components/PetProfileEditor` містить поля профілю й кадрування аватара для спільного редактора простору. Вибір вкладок використовує `PillSelector`, а активний варіант має стан `aria-pressed`.
| `useAuth()` | Зручний доступ до profileStore |
| `useWeather()` | Погода по місту профілю |
| `useMimirHint(context)` | Статична підказка Міміра по контексту |
| `useMimirAiHint(userId, enabled)` | AI-підказка Міміра (JSON); частота з uiStore, факт показу за профілем і датою в localStorage (`mimir-shown-*`, минулі дні чистяться) — щоб «Збалансований» не спрацьовував на кожен холодний старт PWA |
| `useSwipeTabs(count)` | Свайп між табами |
| `useLongPress(callback)` | Long press gesture |
| `usePullToRefresh(callback)` | Pull-to-refresh gesture |

### useSwipeToDismiss — обов'язкові параметри
```tsx
const sheetRef = useSwipeToDismiss(onClose, {
  enabled: open,
  overlayRef,   // backdrop для opacity анімації
  bodyRef,      // скролабельний inner element якщо є
})
// Threshold 80px, damping 0.4, velocity check (delta>60 + velocity>0.5)
```

---

## Shared Services (`shared/services/`)

- **`api.ts`** — `authFetch()`: автоматичний JWT refresh (проактивний < 60с до expiry, singleton race prevention)
- **`billing.ts`** — `createBillingCheckout()` та інші billing API виклики (WayForPay checkout, план/ліміти)
- Cloudinary upload — `shared/utils/uploadToCloudinary.ts` (не `services/`), unsigned preset `mimirorg`
- Web Push — `shared/utils/pushManager.ts` + `shared/hooks/usePushSubscription.ts` (не `services/push.ts`)

---

## Правила

- Новий компонент в `shared/` тільки якщо він буде в 3+ фічах
- JSDoc перед кожним компонентом (опис пропсів перед `interface`)
- Семантичні SVG іконки замість emoji у всіх компонентах
- Якщо немає підходящої існуючої іконки — питати юзера, не вставляти emoji

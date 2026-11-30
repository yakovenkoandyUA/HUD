import { useUiStore, type Theme } from '@/shared/store/uiStore'
import styles from './CalendarBackdrop.module.css'

interface ArtworkFrame {
  x: number
  y: number
  width: number
  height: number
}

// Source rectangles exclude the contact sheet's labels and gutters.
const FRAMES: Record<Theme, ArtworkFrame> = {
  aurum: { x: 14, y: 74, width: 744, height: 265 },
  vellum: { x: 779, y: 74, width: 744, height: 265 },
  cyber: { x: 14, y: 406, width: 744, height: 260 },
  noir: { x: 779, y: 406, width: 744, height: 260 },
  pixel: { x: 14, y: 734, width: 744, height: 263 },
  arctic: { x: 779, y: 734, width: 744, height: 263 },
}

const CORNER = 52
const LANDSCAPE = 110
const LANDSCAPE_ARTWORK_URL = '/calendar/themes-pixel.webp'
const ORIGINAL_PIXEL_ARTWORK_URL = '/calendar/themes.webp'

/**
 * Unified pixel landscape calendar backgrounds in all six theme palettes.
 * Nine SVG viewports preserve corners and the lower landscape in both week
 * and month layouts; only the quiet middle stretches. The original PIXEL
 * background is preserved; the other themes use the new landscape atlas.
 */
const CalendarBackdrop = () => {
  const theme = useUiStore(state => state.theme)
  const frame = FRAMES[theme] ?? FRAMES.vellum
  const artworkUrl = theme === 'pixel' ? ORIGINAL_PIXEL_ARTWORK_URL : LANDSCAPE_ARTWORK_URL
  const columns = [
    { start: frame.x, size: CORNER },
    { start: frame.x + CORNER, size: frame.width - CORNER * 2 },
    { start: frame.x + frame.width - CORNER, size: CORNER },
  ]
  const rows = [
    { start: frame.y, size: CORNER },
    { start: frame.y + CORNER, size: frame.height - CORNER - LANDSCAPE },
    { start: frame.y + frame.height - LANDSCAPE, size: LANDSCAPE },
  ]

  return (
    <div className={styles.background} aria-hidden="true">
      {rows.flatMap((row, rowIndex) => columns.map((column, columnIndex) => (
        <svg
          key={`${rowIndex}-${columnIndex}`}
          className={styles.tile}
          viewBox={`${column.start} ${row.start} ${column.size} ${row.size}`}
          preserveAspectRatio="none"
          focusable="false"
        >
          <image href={artworkUrl} width="1536" height="1024" />
        </svg>
      )))}
    </div>
  )
}

export default CalendarBackdrop

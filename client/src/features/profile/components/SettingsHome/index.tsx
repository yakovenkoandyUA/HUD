import NavigationList from '../NavigationList'
import styles from './SettingsHome.module.css'

/** Головна сторінка налаштувань: короткі групи з переходами до окремих форм. */
const SettingsHome = () => (
  <div className={styles.root}>
    <NavigationList title="Загальні" items={[
      { label: 'Місто та сповіщення', description: 'Погода і нагадування на цьому пристрої', to: '/profile/settings/general' },
    ]} />
    <NavigationList title="Безпека та дані" items={[
      { label: 'Безпека', description: 'Пароль і PIN-код', to: '/profile/settings/security' },
      { label: 'Мої дані', description: 'Експорт даних і видалення акаунту', to: '/profile/settings/data' },
    ]} />
    <NavigationList title="Застосунок" items={[
      { label: 'Про застосунок', description: 'Встановлення, кеш і юридична інформація', to: '/profile/settings/about' },
    ]} />
  </div>
)

export default SettingsHome

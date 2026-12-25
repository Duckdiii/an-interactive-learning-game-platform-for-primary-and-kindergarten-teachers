import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import SettingsMenu from '../components/settings/SettingsMenu'
import Icon from '../components/ui/Icon'
import type { IconName } from '../components/ui/Icon'
import { viText } from '../constants/viText'
import { HonorificContext } from '../context/HonorificContext'
import DisplayPreferencesProvider from '../context/DisplayPreferencesContext'
import { useAuth } from '../hooks/useAuth'
import { useHonorific, useTeacherAddress, useTeacherProfile } from '../hooks/useTeacherProfile'
import { ROUTES } from '../routes/paths'
import { initialOf } from '../utils/initials'

// Trình soạn thảo (ROUTES.workspaceEditor) không nằm trên thanh điều hướng: giáo viên mở nó từ trang "Trò chơi của tôi",
// nên mục này không dùng `end` để vẫn được tô sáng khi đang ở trình soạn thảo.
const navigationItems: ReadonlyArray<{
  label: string
  to: string
  end: boolean
  icon: IconName
}> = [
  { label: viText.nav.home, to: ROUTES.dashboard, end: true, icon: 'home' },
  { label: viText.nav.myGames, to: ROUTES.workspace, end: false, icon: 'library' },
  { label: viText.nav.results, to: ROUTES.results, end: true, icon: 'chart' },
  { label: viText.nav.classrooms, to: ROUTES.classrooms, end: true, icon: 'user' },
  { label: viText.nav.teacherProfile, to: ROUTES.teacherProfile, end: true, icon: 'user' },
  { label: 'Gửi góp ý', to: ROUTES.feedback, end: true, icon: 'pencil' },
  { label: viText.nav.createGame, to: ROUTES.createGame, end: true, icon: 'sparkles' },
]

// 7 trang làm việc của giáo viên hiển thị nút Cài đặt dùng chung (không hiện ở trình soạn thảo toàn màn hình).
const SETTINGS_ROUTES = new Set<string>([
  ROUTES.dashboard,
  ROUTES.workspace,
  ROUTES.results,
  ROUTES.classrooms,
  ROUTES.teacherProfile,
  ROUTES.feedback,
  ROUTES.createGame,
])

export default function AppLayout() {
  return (
    <DisplayPreferencesProvider>
      <AppLayoutShell />
    </DisplayPreferencesProvider>
  )
}

function AppLayoutShell() {
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()
  const location = useLocation()
  const isDashboard = location.pathname === ROUTES.dashboard
  const showSettings = SETTINGS_ROUTES.has(location.pathname)
  const mainRef = useRef<HTMLElement>(null)
  // Đăng xuất cũng xóa bộ nhớ đệm truy vấn (danh sách game, game đang mở): máy dùng chung không giữ dữ liệu của người trước.
  // Chặn bấm hai lần khi mạng chậm: lần thứ hai sẽ gặp 401 và kéo theo một lượt refresh vô ích.
  const isLoggingOut = useRef(false)
  const handleLogout = async () => {
    if (isLoggingOut.current) return
    isLoggingOut.current = true
    await logout()
    queryClient.clear()
  }
  const profile = useTeacherProfile()
  const avatar = profile.isError ? null : (profile.data?.avatar?.trim() || null)
  const addressee = useTeacherAddress()
  const honorific = useHonorific() ?? 'thầy cô'
  const displayName = addressee
    ? addressee.charAt(0).toLocaleUpperCase('vi-VN') + addressee.slice(1)
    : user?.email || viText.layout.fallbackUser

  // Sang trang mới (trong ứng dụng) thì đưa tiêu điểm về nội dung chính và cuộn lên đầu: người dùng bàn phím và trình
  // đọc màn hình không bị kẹt ở thanh điều hướng, người dùng điện thoại không đứng giữa trang cũ. Lúc vừa mở trang thì
  // KHÔNG chuyển tiêu điểm, để phím Tab đầu tiên vẫn tới liên kết "Bỏ qua điều hướng".
  // Mở thẳng hoặc tải lại trang (loại điều hướng POP, kể cả F5 sau khi đã đi vài trang: trình duyệt tự khôi phục vị trí
  // cuộn) thì coi như đã ở đúng trang; đến từ trang khác trong ứng dụng (vd. vừa đăng nhập xong, nút đăng nhập đã biến
  // mất, loại PUSH/REPLACE) thì vẫn đưa tiêu điểm về nội dung chính.
  const navigationType = useNavigationType()
  const lastPath = useRef<string | null>(
    navigationType === 'POP' ? location.pathname : null,
  )
  useEffect(() => {
    if (lastPath.current === location.pathname) return

    lastPath.current = location.pathname
    window.scrollTo({ top: 0 })

    // Trang mới đã tự đặt tiêu điểm vào một ô cụ thể (ví dụ ô chọn khối lớp khi vào "Tạo ngẫu nhiên") thì giữ nguyên.
    // Effect của trang con chạy trước effect của layout nên kiểm tra được ở đây.
    const main = mainRef.current
    const active = document.activeElement
    if (main && active && active !== main && main.contains(active)) return

    main?.focus({ preventScroll: true })
  }, [location.pathname])

  return (
    <HonorificContext.Provider value={honorific}>
    <div className="min-h-screen bg-paper text-ink lg:grid lg:grid-cols-[5.5rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-brand-strong focus:shadow-lg"
      >
        {viText.layout.skipToContent}
      </a>

      {/* Cột sidebar là một ô của lưới nên luôn cao bằng cả trang (nền trắng liền mạch dù trang dài hơn màn hình);
          phần nội dung bên trong dính trên cùng và cao đúng một màn hình nên không cuộn theo trang.
          Cao khoảng 560px để laptop 1366x768 thấy đủ; thấp hơn nữa thì overflow-y-auto vẫn cuộn tới được Đăng xuất. */}
      <aside className="hidden border-r border-line bg-surface lg:block">
        <div className="sticky top-0 flex h-screen flex-col items-center overflow-y-auto px-1.5 py-2 [scrollbar-width:thin]">
          <BrandMark />
          <p className="sr-only">{viText.appName}</p>

          <nav aria-label={viText.layout.navLabel} className="mt-3 w-full space-y-0.5">
            {navigationItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-center text-xs font-bold leading-tight transition',
                    isActive
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-ink-soft hover:bg-brand-soft/60 hover:text-brand-strong',
                  ].join(' ')
                }
              >
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto flex w-full flex-col items-center gap-0.5 pt-2">
            {/* title chỉ bọc ảnh và tên, để rê chuột vào Đăng xuất không hiện email. */}
            <div
              className="flex w-full flex-col items-center gap-0.5"
              title={user?.fullName ? `${displayName} · ${user.email}` : displayName}
            >
              <Avatar name={displayName} avatar={avatar} />
              <p className="w-full truncate text-center text-xs font-bold">{displayName}</p>
              {user?.fullName ? <p className="sr-only">{user.email}</p> : null}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold text-ink-soft transition hover:bg-brand-soft/60 hover:text-brand-strong"
            >
              <Icon name="logout" />
              {viText.layout.signOut}
            </button>
          </div>
        </div>
      </aside>

      <header data-onboarding-header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-ink/10 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
          {showSettings ? <SettingsMenu compact /> : null}
          <Avatar name={displayName} avatar={avatar} />
          <button
            type="button"
            onClick={handleLogout}
            aria-label={viText.layout.signOut}
            className="grid h-11 w-11 place-items-center rounded-xl border-2 border-ink/15 text-ink-soft transition hover:border-brand hover:text-brand-strong"
          >
            <Icon name="logout" />
          </button>
        </div>
      </header>

      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className={[
          'relative mx-auto w-full min-w-0 max-w-6xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-6 outline-none sm:px-6 sm:pb-28 sm:pt-8 lg:mx-0 lg:max-w-none lg:px-10 lg:pb-12',
          showSettings && !isDashboard ? 'lg:pt-12 2xl:pt-8' : '',
          // Trang chủ là phòng học: tường, dây cờ; overflow-clip cắt phần sàn rộng quá khung.
          // Trên laptop/desktop (xl+), căn giữa theo chiều cao màn hình với đệm gọn để toàn bộ Dashboard nằm trọn khung nhìn.
          isDashboard ? 'classroom-wall isolate overflow-clip max-sm:pb-[calc(8rem+env(safe-area-inset-bottom))] lg:px-6 lg:pb-4 lg:pt-9 xl:flex xl:min-h-dvh xl:flex-col xl:justify-center xl:px-7 xl:pb-2.5 xl:pt-7 2xl:px-10' : '',
        ].join(' ')}
      >
        {showSettings ? (
          <div className="absolute right-7 top-1.5 z-50 hidden lg:block 2xl:right-10">
            <SettingsMenu />
          </div>
        ) : null}
        <div
          key={location.pathname}
          className={[
            'page-in mx-auto',
            location.pathname.startsWith('/workspace/editor')
              ? 'w-full max-w-[1780px]'
              : // Trang chủ chia hai cột (bảng lớp và cột bên phải) nên rộng hơn các trang khác.
                isDashboard
                ? 'w-full max-w-[106rem]'
                : location.pathname === ROUTES.createGame
                  ? 'w-full max-w-7xl'
                  : 'max-w-5xl',
          ].join(' ')}
        >
          <Outlet />
        </div>
      </main>

      <nav
        aria-label={viText.layout.navLabelCompact}
        className={[
          // Trình soạn có màn chơi thử: thanh 2 hàng cố định sẽ che khay đáp án và nút nộp, nên để nằm cuối trang.
          location.pathname.startsWith('/workspace/editor') ? 'relative' : 'fixed inset-x-0 bottom-0 z-20',
          'grid grid-cols-4 border-t border-ink/10 bg-white pb-[env(safe-area-inset-bottom)] sm:grid-cols-7 lg:hidden',
        ].join(' ')}
      >
        {navigationItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              [
                'relative flex flex-col items-center justify-center gap-1 px-2 text-center text-xs font-semibold transition sm:text-sm',
                isDashboard ? 'min-h-13 sm:min-h-16' : 'min-h-16',
                isActive ? 'text-brand-strong' : 'text-ink-soft',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-brand"
                  />
                ) : null}
                <Icon name={item.icon} className="h-6 w-6" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
    </HonorificContext.Provider>
  )
}

function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="grid h-11 w-11 shrink-0 -rotate-6 place-items-center rounded-xl bg-sun font-display text-lg font-extrabold text-sun-ink shadow-base-sun"
    >
      AI
    </span>
  )
}

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-3 px-1">
      <BrandMark />
      <p className="min-w-0 truncate font-display text-lg font-extrabold">{viText.appName}</p>
    </div>
  )
}

function Avatar({ name, avatar }: { name: string; avatar?: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = avatar && avatar !== failedSrc ? avatar : null

  return (
    <span
      aria-hidden="true"
      className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-sun-soft font-display text-lg font-extrabold text-ink ring-2 ring-sun"
    >
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        initialOf(name)
      )}
    </span>
  )
}

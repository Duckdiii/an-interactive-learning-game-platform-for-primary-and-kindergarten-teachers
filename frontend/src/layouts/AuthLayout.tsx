import { Link, NavLink, Outlet } from 'react-router-dom'
import Card from '../components/ui/Card'
import { viText } from '../constants/viText'
import { ROUTES } from '../routes/paths'

const authNavigation = [
  { label: viText.auth.tabLogin, to: ROUTES.login },
  { label: viText.auth.tabRegister, to: ROUTES.register },
]

// Nền GIF xanh gần giống nhưng không trùng hẳn màu cột: làm mờ bốn cạnh để không lộ đường viền khung.
const FADE = 'transparent, #000 7%, #000 93%, transparent'
const FEATHER_MASK = {
  maskImage: `linear-gradient(to right, ${FADE}), linear-gradient(to bottom, ${FADE})`,
  maskComposite: 'intersect',
  WebkitMaskImage: `linear-gradient(to right, ${FADE}), linear-gradient(to bottom, ${FADE})`,
  WebkitMaskComposite: 'source-in',
} as const

// Cột thương hiệu dùng chung cho đăng nhập và đăng ký. Thông điệp ngay dưới logo; ảnh động minh họa lớp học nằm sát đáy cột.
function HeroContent() {
  return (
    <div className="relative hidden lg:flex lg:flex-1 lg:flex-col lg:pt-12">
      <p className="max-w-xl font-display text-5xl font-extrabold leading-tight">
        {viText.auth.heroTitle}
      </p>
      <p className="mt-5 max-w-lg text-lg font-semibold leading-8 text-white/90">
        {viText.auth.heroDescription}
      </p>
      {/* Ảnh động chỉ để trang trí: nặng ~3MB nên lazy + ẩn (không tải) ở màn hẹp và khi người dùng chọn giảm chuyển động. */}
      <img
        src={`${import.meta.env.BASE_URL}images/gif_login.gif`}
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={640}
        height={360}
        style={FEATHER_MASK}
        className="-mx-12 -mb-6 mt-auto w-[calc(100%+6rem)] max-w-none motion-reduce:hidden"
      />
    </div>
  )
}

export default function AuthLayout() {
  return (
    <main className="min-h-screen bg-paper text-ink lg:grid lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:p-6">
      {/* Dưới lg: chỉ một dải thương hiệu gọn để form nằm ngay màn hình đầu tiên. */}
      <section className="relative overflow-hidden bg-brand-strong px-6 py-4 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:rounded-[32px] lg:px-12 lg:py-11">
        <Link
          to={ROUTES.login}
          className="relative inline-flex min-h-11 items-center gap-3"
        >
          <span className="grid h-11 w-11 -rotate-6 place-items-center rounded-2xl bg-sun font-display text-lg font-extrabold text-sun-ink shadow-base-sun">
            AI
          </span>
          <span className="font-display text-xl font-extrabold">{viText.appName}</span>
        </Link>

        <HeroContent />
        <span aria-hidden="true" className="hidden lg:block" />
      </section>

      <section className="relative flex min-w-0 flex-col items-center px-6 py-8 sm:px-10 lg:justify-center lg:py-12">
        <Card padding="lg" className="w-full min-w-0 max-w-md">
          <nav
            aria-label={viText.auth.tabsLabel}
            className="mb-6 grid grid-cols-2 rounded-2xl bg-paper p-1"
          >
            {authNavigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  [
                    'flex min-h-12 items-center justify-center rounded-xl text-base transition',
                    isActive
                      ? 'bg-brand font-black text-white'
                      : 'font-extrabold text-ink hover:bg-brand-soft hover:text-brand-strong',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <Outlet />
        </Card>
      </section>
    </main>
  )
}

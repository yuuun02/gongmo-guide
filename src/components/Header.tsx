
import { Link } from 'react-router'

type HeaderProps = {
  onFindContests: () => void
}

function Header({ onFindContests }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-5">

        {/* 로고 */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white">
            C
          </div>

          <span className="text-base font-extrabold tracking-tight text-[#111b45] sm:text-xl">
            ContestFit
          </span>
        </Link>

        {/* 데스크톱 메뉴 */}
        <nav className="hidden items-center gap-9 text-sm font-semibold md:flex">
          <button
            type="button"
            onClick={onFindContests}
            className="cursor-pointer text-blue-600"
          >
            공모전 찾기
          </button>

          <Link
            to="/analytics"
            className="text-slate-600 hover:text-blue-600"
          >
            분석 리포트
          </Link>

          <Link
            to="/about"
            className="text-slate-600 hover:text-blue-600"
          >
            서비스 소개
          </Link>
        </nav>

        {/* 모바일 메뉴 */}
        <nav className="flex shrink-0 items-center gap-2 md:hidden">
          <Link
            to="/analytics"
            className="text-xs font-semibold text-slate-600 hover:text-blue-600 sm:text-sm"
          >
            분석
          </Link>

          <Link
            to="/about"
            className="text-xs font-semibold text-slate-600 hover:text-blue-600 sm:text-sm"
          >
            소개
          </Link>

          <button
            type="button"
            onClick={onFindContests}
            aria-label="공모전 검색"
            className="cursor-pointer rounded-full p-2 text-slate-600 hover:bg-slate-100"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 5 5" />
            </svg>
          </button>
        </nav>
      </div>
    </header>
  )
}

export default Header

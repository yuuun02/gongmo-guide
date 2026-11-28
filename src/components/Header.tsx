
import { useState } from 'react'
import {
  Link,
  NavLink,
  useNavigate,
} from 'react-router'

type HeaderProps = {
  onFindContests: () => void
}

function SignpostLogo() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 5V36"
        stroke="#1F4D3A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M10 9H29L36 15L29 21H10V9Z"
        fill="#F2B705"
        stroke="#1F4D3A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M19 23H7L3 28L7 33H19V23Z"
        fill="#1F4D3A"
      />
    </svg>
  )
}

function Header({ onFindContests }: HeaderProps) {
  const navigate = useNavigate()
  const [headerSearch, setHeaderSearch] = useState('')

  function submitSearch(event: React.FormEvent) {
    event.preventDefault()

    const keyword = headerSearch.trim()

    navigate(
      keyword
        ? `/contests?search=${encodeURIComponent(keyword)}`
        : '/contests'
    )
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex h-full items-center border-b-2 px-1 text-sm font-semibold transition-colors ${
      isActive
        ? 'border-[#1F4D3A] text-[#1F4D3A]'
        : 'border-transparent text-[#565E59] hover:text-[#1F4D3A]'
    }`

  return (
    <header className="sticky top-0 z-50 border-b border-[#D8DDD9] bg-white">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-5 px-4 sm:px-8">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2"
          aria-label="공모길잡이 메인"
        >
          <SignpostLogo />

          <span className="text-lg font-bold tracking-[-0.03em] text-[#1F4D3A] sm:text-xl">
            공모길잡이
          </span>
        </Link>

        <nav className="hidden h-full items-center gap-5 lg:flex">
          <NavLink to="/" end className={navClass}>
            맞춤 탐색
          </NavLink>

          <NavLink to="/contests" className={navClass}>
            공모전 찾기
          </NavLink>

          <NavLink to="/analytics" className={navClass}>
            분석 리포트
          </NavLink>

          <NavLink to="/about" className={navClass}>
            서비스 소개
          </NavLink>
        </nav>

        <form
          onSubmit={submitSearch}
          className="hidden w-[220px] items-center border border-[#BCC4BF] bg-white px-3 focus-within:border-[#1F4D3A] lg:flex"
          style={{ borderRadius: 6, height: 42 }}
        >
          <input
            value={headerSearch}
            onChange={(event) =>
              setHeaderSearch(event.target.value)
            }
            placeholder="공모전 이름, 주최 기관"
            aria-label="공모전 검색"
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
          />

          <button
            type="submit"
            aria-label="검색"
            className="text-[#1F4D3A]"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 5 5" />
            </svg>
          </button>
        </form>

        <nav className="flex shrink-0 items-center gap-3 lg:hidden">
          <Link
            to="/analytics"
            className="text-xs font-semibold text-[#565E59] sm:text-sm"
          >
            분석
          </Link>

          <Link
            to="/about"
            className="text-xs font-semibold text-[#565E59] sm:text-sm"
          >
            소개
          </Link>

          <button
            type="button"
            onClick={onFindContests}
            aria-label="공모전 찾기"
            className="flex h-9 w-9 items-center justify-center text-[#1F4D3A]"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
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

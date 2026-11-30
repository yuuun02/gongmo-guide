
import { useState, type FormEvent } from 'react'
import {
  Link,
  NavLink,
  useNavigate,
} from 'react-router'

import { useFavorites } from '../lib/favorites'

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

function BookmarkIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" />
    </svg>
  )
}

function SearchIcon() {
  return (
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
  )
}

function Header({
  onFindContests,
}: HeaderProps) {
  const navigate = useNavigate()
  const favoriteIds = useFavorites()

  const [headerSearch, setHeaderSearch] =
    useState('')

  function submitSearch(event: FormEvent) {
    event.preventDefault()

    const keyword = headerSearch.trim()

    navigate(
      keyword
        ? `/contests?search=${encodeURIComponent(keyword)}`
        : '/contests'
    )
  }

  const navClass = ({
    isActive,
  }: {
    isActive: boolean
  }) =>
    `flex h-full items-center gap-1.5 border-b-2 px-1 text-sm font-semibold transition-colors ${
      isActive
        ? 'border-[#1F4D3A] text-[#1F4D3A]'
        : 'border-transparent text-[#565E59] hover:text-[#1F4D3A]'
    }`

  return (
    <header className="sticky top-0 z-50 border-b border-[#D8DDD9] bg-white">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
        {/* 로고 */}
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

        {/* 데스크톱 메뉴 */}
        <nav className="hidden h-full items-center gap-4 lg:flex">
          <NavLink
            to="/"
            end
            className={navClass}
          >
            맞춤 탐색
          </NavLink>

          <NavLink
            to="/contests"
            className={navClass}
          >
            공모전 찾기
          </NavLink>

          <NavLink
            to="/favorites"
            className={navClass}
          >
            즐겨찾기

            {favoriteIds.length > 0 && (
              <span className="rounded bg-[#E4EDE7] px-1.5 py-0.5 text-xs text-[#1F4D3A]">
                {favoriteIds.length}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/analytics"
            className={navClass}
          >
            분석 리포트
          </NavLink>

          <NavLink
            to="/about"
            className={navClass}
          >
            서비스 소개
          </NavLink>
        </nav>

        {/* 데스크톱 검색창 */}
        <form
          onSubmit={submitSearch}
          role="search"
          className="hidden h-10 w-[180px] items-center gap-2 rounded-md border border-[#BCC4BF] bg-white px-3 focus-within:border-[#1F4D3A] xl:flex"
        >
          <input
            value={headerSearch}
            onChange={(event) =>
              setHeaderSearch(
                event.target.value
              )
            }
            placeholder="공모전 검색"
            aria-label="공모전 검색"
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
          />

          <button
            type="submit"
            aria-label="검색"
            className="text-[#1F4D3A]"
          >
            <SearchIcon />
          </button>
        </form>

        {/* 모바일 메뉴 */}
        <nav className="flex shrink-0 items-center gap-3 lg:hidden">
          <Link
            to="/about"
            className="text-xs font-semibold text-[#565E59] sm:text-sm"
          >
            소개
          </Link>

          <Link
            to="/favorites"
            aria-label={`즐겨찾기 ${favoriteIds.length}개`}
            className="relative flex h-9 w-9 items-center justify-center text-[#1F4D3A]"
          >
            <BookmarkIcon />

            {favoriteIds.length > 0 && (
              <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#F2B705] px-1 text-[10px] font-bold text-[#1B1F1D]">
                {favoriteIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onFindContests}
            aria-label="공모전 찾기"
            className="flex h-9 w-9 items-center justify-center text-[#1F4D3A]"
          >
            <SearchIcon />
          </button>
        </nav>
      </div>
    </header>
  )
}

export default Header

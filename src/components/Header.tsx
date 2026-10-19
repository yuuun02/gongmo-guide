
type HeaderProps = {
  onFindContests: () => void
}

function Header({ onFindContests }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1180px] items-center justify-between px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white">
            C
          </div>
          <span className="text-xl font-extrabold tracking-tight text-[#111b45]">
            ContestFit
          </span>
        </div>

        <nav className="hidden items-center gap-9 text-sm font-semibold md:flex">
          <button
            onClick={onFindContests}
            className="cursor-pointer text-blue-600"
          >
            공모전 찾기
          </button>
          <span className="text-slate-400">
            분석 리포트
          </span>
          <span className="text-slate-400">
            서비스 소개
          </span>
        </nav>

        <div className="flex items-center gap-3 text-slate-600">
          <button
            onClick={onFindContests}
            aria-label="공모전 검색"
            className="cursor-pointer rounded-full p-2 hover:bg-slate-100"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 5 5" />
            </svg>
          </button>

          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50">
            👤
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header

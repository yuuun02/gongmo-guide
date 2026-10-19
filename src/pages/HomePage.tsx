
import { useState } from 'react'
import { contests, categories } from '../data/contests'
import Header from '../components/Header'
import ContestCard from '../components/ContestCard'
import '../App.css'

function getRemainingDays(deadline: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const endDate = new Date(`${deadline}T00:00:00`)

  return Math.ceil(
    (endDate.getTime() - today.getTime()) / 86400000
  )
}

function HomePage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('전체')
  const [showAll, setShowAll] = useState(false)

  const filteredContests = contests.filter((contest) => {
    const matchesCategory =
      category === '전체' || contest.tags.includes(category)

    const keyword = search.toLowerCase().trim()

    const matchesSearch =
      contest.title.toLowerCase().includes(keyword) ||
      contest.description.toLowerCase().includes(keyword) ||
      contest.tags.some((tag) =>
        tag.toLowerCase().includes(keyword)
      )

    return matchesCategory && matchesSearch
  })

  const visibleContests =
    showAll || search || category !== '전체'
      ? filteredContests
      : filteredContests.slice(0, 3)

  const urgentCount = contests.filter((contest) => {
    const days = getRemainingDays(contest.deadline)
    return days >= 0 && days <= 14
  }).length

  const studentCount = contests.filter((contest) =>
    contest.target.includes('대학생')
  ).length

  const moveToContests = () => {
    setShowAll(true)

    document.getElementById('contest-list')?.scrollIntoView({
      behavior: 'smooth',
    })
  }

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <Header onFindContests={moveToContests} />

      <main className="mx-auto max-w-[1180px] px-5 pb-20">

        {/* Hero Section */}
        <section className="relative mt-8 overflow-hidden rounded-[28px] border border-blue-100 bg-gradient-to-br from-[#eaf3ff] via-[#f5f5ff] to-[#e7eaff] px-7 py-12 shadow-sm md:px-14 md:py-16">
          <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-32 h-48 w-48 rounded-full bg-violet-200/50 blur-3xl" />

          <div className="relative z-10 max-w-[680px]">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-4 py-2 text-xs font-bold text-blue-600">
              ✨ 나에게 딱 맞는 공모전 탐색 플랫폼
            </span>

            <h1 className="text-[32px] font-extrabold leading-[1.35] tracking-tight text-[#101a39] md:text-[45px]">
              나에게 맞는 공모전,
              <br />
              <span className="text-[#2463ed]">
                찾는 것부터 준비까지.
              </span>
            </h1>

            <p className="mt-5 text-sm leading-7 text-slate-600 md:text-base">
              여러 사이트의 공모전 정보를 한곳에서 모아
              <br />
              분석해 드려요.
              <br />
              관심 분야에 맞는 공모전을 쉽고 빠르게 찾아보세요.
            </p>

            {/* Search */}
            <form
              onSubmit={(event) => {
                event.preventDefault()
                moveToContests()
              }}
              className="mt-9 flex max-w-[630px] items-center rounded-2xl border border-blue-100 bg-white p-2 shadow-lg shadow-blue-100/60"
            >
              <input
                type="text"
                placeholder="관심 키워드나 주제를 검색해보세요."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="min-w-0 flex-1 px-4 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />

              <button
                type="submit"
                aria-label="검색"
                className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700"
              >
                <svg
                  width="23"
                  height="23"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16 16 5 5" />
                </svg>
              </button>
            </form>

            {/* Categories */}
            <div className="mt-5 flex flex-wrap gap-2">
              {categories.map((item) => (
                <button
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
                    category === item
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                      : 'border border-slate-200 bg-white/85 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Hero Illustration */}
          <div className="pointer-events-none absolute bottom-14 right-12 hidden lg:block">
            <div className="relative flex h-64 w-64 items-center justify-center">
              <div className="absolute h-56 w-56 rounded-full bg-blue-200/50" />
              <div className="absolute right-0 top-0 text-6xl">
                💡
              </div>
              <div className="relative mt-12 text-[125px] drop-shadow-xl">
                👩🏻‍💻
              </div>
              <span className="absolute left-0 top-5 text-3xl text-blue-500">
                ✦
              </span>
              <span className="absolute bottom-1 right-0 text-2xl text-violet-500">
                ✦
              </span>
            </div>
          </div>
        </section>

        {/* Statistics */}
        <section className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
              👥
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                등록된 공모전
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {contests.length}개
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-3xl">
              📅
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                14일 이내 마감
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {urgentCount}개
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">
              🎓
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                대학생 참여 가능
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {studentCount}개
              </p>
            </div>
          </div>
        </section>

        {/* Contest List */}
        <section id="contest-list" className="mt-14 scroll-mt-28">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-[#111b39]">
                지금 주목할 공모전
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                관심 있는 공모전을 찾아보세요.
              </p>
            </div>

            <button
              onClick={() => setShowAll((previous) => !previous)}
              className="shrink-0 cursor-pointer text-sm font-bold text-blue-600 hover:text-blue-800"
            >
              {showAll ? '접기 ↑' : '전체보기 →'}
            </button>
          </div>

          <div className="mb-5 flex items-center justify-between">
            <p className="text-sm text-slate-600">
              총{' '}
              <span className="font-bold text-blue-600">
                {filteredContests.length}
              </span>
              개의 공모전이 있습니다.
            </p>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-500">
              예시 데이터
            </span>
          </div>

          {visibleContests.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visibleContests.map((contest) => (
                <ContestCard
                  key={contest.id}
                  contest={contest}
                  remaining={getRemainingDays(contest.deadline)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
              <div className="mb-4 text-5xl">🔍</div>
              <h3 className="font-bold text-slate-800">
                검색 결과가 없습니다.
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                다른 키워드나 카테고리를 선택해 보세요.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1180px] px-5 py-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-extrabold text-[#111b45]">
                ContestFit
              </p>
              <p className="mt-1 text-xs text-slate-500">
                공모길잡이 | 나에게 맞는 공모전을 찾는 가장 쉬운 방법
              </p>
            </div>
            <p className="text-xs text-slate-400">
              © 2026 ContestFit. Prototype.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default HomePage

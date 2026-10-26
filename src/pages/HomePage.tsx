
import { useEffect, useState } from 'react'
import Header from '../components/Header'
import ContestCard from '../components/ContestCard'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'
import '../App.css'

function HomePage() {
  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('전체')

  const [realtimeStatus, setRealtimeStatus] = useState('연결 중')
  const navigate = useNavigate()

  // Supabase 데이터 조회 및 실시간 구독
  useEffect(() => {
    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const data = await getContests()

        if (!active || currentRequest !== requestId) return

        setContests(data)
        setError(null)
      } catch (err) {
        if (!active || currentRequest !== requestId) return

        setError(
          err instanceof Error
            ? err.message
            : '데이터 조회에 실패했습니다.'
        )
      } finally {
        if (active && currentRequest === requestId) {
          setLoading(false)
        }
      }
    }

    // 최초 데이터 조회
    void loadContests()

    // 공모전 데이터 변경 감지
    const channel = supabase
      .channel('contests-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'contests',
        },
        () => {
          // 데이터 변경 시 최신 목록 다시 조회
          void loadContests()
        }
      )
      .subscribe((status) => {
        if (!active) return

        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('연결됨')
          void loadContests()
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setRealtimeStatus('연결 끊김')
        }
      })

    // 페이지를 벗어나면 실시간 구독 해제
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  // DB에 등록된 태그로 카테고리 생성
  const categories = [
    '전체',
    ...Array.from(
      new Set(
        contests.flatMap((contest) => contest.tags ?? [])
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ]

  // 검색 및 카테고리 필터
  const filteredContests = contests.filter((contest) => {
    const keyword = search.toLowerCase().trim()

    const searchableText = [
      contest.title,
      contest.description,
      contest.organizer,
      ...(contest.tags ?? []),
      ...(contest.target ?? []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const matchesSearch = searchableText.includes(keyword)

    const matchesCategory =
      category === '전체' ||
      (contest.tags ?? []).includes(category)

    return matchesSearch && matchesCategory
  })

  // 기본적으로 공모전 3개 표시
  const visibleContests =
    search || category !== '전체'
      ? filteredContests
      : filteredContests.slice(0, 3)

  // 14일 이내 마감 공모전
  const urgentCount = contests.filter((contest) => {
    if (!contest.deadline) return false

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const endDate = new Date(
      `${contest.deadline}T00:00:00`
    )

    const days = Math.ceil(
      (endDate.getTime() - today.getTime()) / 86400000
    )

    return days >= 0 && days <= 14
  }).length

  // 대학생 참여 가능 공모전
  const studentCount = contests.filter((contest) =>
    (contest.target ?? []).includes('대학생')
  ).length

  const moveToContests = () => {
    navigate('/contests')
  }

  const handleSearch = () => {
  const keyword = search.trim()

  if (keyword) {
    navigate(`/contests?search=${encodeURIComponent(keyword)}`)
  } else {
    navigate('/contests')
  }
}

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <Header onFindContests={moveToContests} />

      <main className="mx-auto max-w-[1180px] px-5 pb-20">

        {/* 메인 소개 */}
        <section className="mt-8 rounded-2xl bg-blue-50 p-10">
          <h1 className="text-3xl font-extrabold text-slate-900">
            나에게 맞는 공모전,
            <br />
            <span className="text-blue-600">
              찾는 것부터 준비까지.
            </span>
          </h1>

          <p className="mt-4 text-sm text-slate-600">
            여러 사이트에 흩어진 공모전 정보를
            한곳에서 찾아보세요.
          </p>

          {/* 검색창 */}
          <form
            onSubmit={(event) => {
              event.preventDefault()
              handleSearch()
            }}    
            className="mt-8 flex max-w-2xl gap-2"
          >
            <input
              type="text"
              placeholder="공모전 제목, 분야, 주최 기관 검색"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
            />

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
            >
              검색
            </button>
          </form>

          {/* 분야 필터 */}
          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`rounded-full px-4 py-2 text-sm ${
                  category === item
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        {/* 통계 */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              등록된 공모전
            </p>
            <p className="mt-2 text-2xl font-bold">
              {loading ? '-' : contests.length}개
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              14일 이내 마감
            </p>
            <p className="mt-2 text-2xl font-bold">
              {loading ? '-' : urgentCount}개
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">
              대학생 참여 가능
            </p>
            <p className="mt-2 text-2xl font-bold">
              {loading ? '-' : studentCount}개
            </p>
          </div>
        </section>

        {/* 공모전 목록 */}
        <section
          id="contest-list"
          className="mt-12 scroll-mt-28"
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                공모전 목록
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                총 {filteredContests.length}개의 공모전
              </p>

              {/* 실시간 연결 상태 */}
              <p className="mt-2 text-xs text-slate-400">
                실시간 데이터 연결: {realtimeStatus}
              </p>
            </div>

            <button
              onClick={() => navigate('/contests')}
              className="font-semibold text-blue-600"
            >
              전체보기 →
            </button>
          </div>

          {/* 로딩 */}
          {loading && (
            <p className="py-10 text-center text-slate-500">
              공모전 정보를 불러오는 중입니다...
            </p>
          )}

          {/* 오류 */}
          {error && (
            <p className="rounded-xl bg-red-50 p-5 text-red-600">
              데이터 조회 오류: {error}
            </p>
          )}

          {/* 조회 결과 */}
          {!loading && !error && (
            visibleContests.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {visibleContests.map((contest) => (
                  <ContestCard
                    key={contest.id}
                    contest={contest}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-white p-12 text-center text-slate-500">
                등록된 공모전이 없습니다.
              </div>
            )
          )}
        </section>
      </main>
    </div>
  )
}

export default HomePage


import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import Header from '../components/Header'
import ContestCard from '../components/ContestCard'
import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

import '../App.css'

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function HomePage() {
  const navigate = useNavigate()

  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('전체')
  const [realtimeStatus, setRealtimeStatus] =
    useState('연결 중')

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

    void loadContests()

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

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  const today = getLocalDate(new Date())

  // 마감되지 않은 공모전
  const activeContests = contests.filter(
    (contest) =>
      contest.deadline === null ||
      contest.deadline >= today
  )

  // 접수 중인 공모전
  const acceptingContests = contests.filter(
    (contest) =>
      contest.start_date !== null &&
      contest.deadline !== null &&
      contest.start_date <= today &&
      contest.deadline >= today
  )

  const acceptingCount = acceptingContests.length

  // 카테고리 생성
  const categories = [
    '전체',
    ...Array.from(
      new Set(
        activeContests.flatMap(
          (contest) => contest.tags ?? []
        )
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ]

  // 검색 및 카테고리 필터
  const filteredContests = activeContests.filter((contest) => {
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

  // 기본 3개 표시
  const visibleContests =
    search || category !== '전체'
      ? filteredContests
      : filteredContests.slice(0, 3)

  // 14일 이내 마감 공모전
  const after14Days = new Date()
  after14Days.setDate(after14Days.getDate() + 14)

  const soonDate = getLocalDate(after14Days)

  const urgentCount = activeContests.filter(
    (contest) =>
      contest.deadline !== null &&
      contest.deadline >= today &&
      contest.deadline <= soonDate
  ).length

  // 대학생 참여 가능 공모전
  const studentCount = activeContests.filter(
    (contest) =>
      (contest.target ?? []).includes('대학생')
  ).length

  const moveToContests = () => {
    navigate('/contests')
  }

  const moveToAcceptingContests = () => {
    navigate('/contests?deadline=open')
  }

  const handleSearch = () => {
    const keyword = search.trim()

    if (keyword) {
      navigate(
        `/contests?search=${encodeURIComponent(keyword)}`
      )
    } else {
      navigate('/contests')
    }
  }

  // 통계 카드 공통 스타일
  // 모바일 높이 100px / 데스크톱 높이 140px
  const statCardClass =
    'flex h-[100px] min-w-0 flex-col justify-between rounded-xl border border-transparent bg-white p-3 shadow-sm sm:h-[140px] sm:p-6'

  const statLabelClass =
    'text-xs leading-5 text-slate-500 sm:text-sm'

  const statValueClass =
    'text-xl font-bold leading-none text-slate-900 sm:text-2xl'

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
                type="button"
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

        {/* 모바일 2x2 / 데스크톱 1x4 */}
        <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">

          {/* 등록된 공모전 */}
          <div className={statCardClass}>
            <p className={statLabelClass}>
              등록된 공모전
            </p>

            <p className={statValueClass}>
              {loading ? '-' : contests.length}개
            </p>
          </div>

          {/* 접수 중 공모전 */}
          <button
            type="button"
            onClick={moveToAcceptingContests}
            aria-label={`접수 중 공모전 ${acceptingCount}개 보기`}
            className={`${statCardClass} cursor-pointer border-blue-100 text-left transition hover:border-blue-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`}
          >
            <div className="min-w-0">
              <p className={statLabelClass}>
                접수 중 공모전
              </p>

              <p className="text-[10px] font-medium leading-4 tracking-tight text-blue-600 sm:mt-1 sm:text-xs">
                접수 중인 공모전 보기 →
              </p>
            </div>

            <p className={`${statValueClass} text-blue-600`}>
              {loading ? '-' : acceptingCount}개
            </p>
          </button>

          {/* 14일 이내 마감 */}
          <div className={statCardClass}>
            <p className={statLabelClass}>
              14일 이내 마감
            </p>

            <p className={statValueClass}>
              {loading ? '-' : urgentCount}개
            </p>
          </div>

          {/* 대학생 참여 가능 */}
          <div className={statCardClass}>
            <p className={statLabelClass}>
              대학생 참여 가능
            </p>

            <p className={statValueClass}>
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
                {' · 마감된 공모전 제외'}
              </p>

              <p className="mt-2 text-xs text-slate-400">
                실시간 데이터 연결: {realtimeStatus}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate('/contests?includeClosed=true')
              }
              className="shrink-0 font-semibold text-blue-600"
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

          {/* 공모전 카드 */}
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
                조건에 맞는 공모전이 없습니다.
              </div>
            )
          )}
        </section>
      </main>
    </div>
  )
}

export default HomePage

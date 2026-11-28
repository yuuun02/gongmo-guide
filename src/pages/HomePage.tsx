
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import Header from '../components/Header'
import ContestCard from '../components/ContestCard'
import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

type Participation = 'all' | 'solo' | 'team'
type SortMode = 'deadline' | 'newest'

const majorOptions = [
  { value: '', label: '전공 무관' },
  { value: 'IT·AI', label: '컴퓨터·소프트웨어' },
  { value: '디자인', label: '디자인' },
  { value: '영상·콘텐츠', label: '영상·미디어' },
  { value: '건축·공간', label: '건축·공간' },
  { value: '데이터·분석', label: '데이터·통계' },
  { value: '마케팅·광고', label: '광고·마케팅' },
  { value: '과학·공학', label: '과학·공학' },
  { value: '문화·예술', label: '문화·예술' },
]

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getRemainingDays(deadline: string | null) {
  if (!deadline) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const end = new Date(`${deadline}T00:00:00`)

  return Math.ceil(
    (end.getTime() - today.getTime()) / 86400000
  )
}

function matchesParticipation(
  value: string | null,
  preference: Participation
) {
  if (preference === 'all') return true
  if (!value) return false

  const normalized = value.replace(/\s/g, '')

  if (
    normalized.includes('모두') ||
    normalized.includes('상관없음') ||
    (normalized.includes('개인') &&
      normalized.includes('팀'))
  ) {
    return true
  }

  return preference === 'solo'
    ? normalized.includes('개인')
    : normalized.includes('팀')
}

function HomePage() {
  const navigate = useNavigate()

  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] = useState('연결 중')

  // 맞춤 탐색 조건
  const [major, setMajor] = useState('')
  const [interests, setInterests] = useState<string[]>([])
  const [participation, setParticipation] =
    useState<Participation>('all')

  const [recommendApplied, setRecommendApplied] =
    useState(false)

  const [category, setCategory] = useState('전체')
  const [sortMode, setSortMode] =
    useState<SortMode>('deadline')

  // 기존 Supabase 실시간 조회 유지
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
            : '공모전 정보를 불러오지 못했습니다.'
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

  // 마감일이 지난 공모전 제외
  const activeContests = contests.filter(
    (contest) =>
      !contest.deadline ||
      contest.deadline >= today
  )

  // 실제 DB에 등록된 태그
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

  function toggleInterest(tag: string) {
    setInterests((previous) =>
      previous.includes(tag)
        ? previous.filter((item) => item !== tag)
        : [...previous, tag]
    )

    setRecommendApplied(false)
  }

  // 맞춤 탐색: 실제 태그와 참가 형태 기준
  const recommendedContests = activeContests.filter(
    (contest) => {
      if (!recommendApplied) return true

      const tags = contest.tags ?? []

      const matchesMajor =
        major === '' || tags.includes(major)

      const matchesInterest =
        interests.length === 0 ||
        interests.some((tag) => tags.includes(tag))

      return (
        matchesMajor &&
        matchesInterest &&
        matchesParticipation(
          contest.participation_type,
          participation
        )
      )
    }
  )

  const filteredContests = recommendedContests
    .filter(
      (contest) =>
        category === '전체' ||
        (contest.tags ?? []).includes(category)
    )
    .sort((a, b) => {
      if (sortMode === 'newest') {
        return b.id - a.id
      }

      if (!a.deadline) return b.deadline ? 1 : b.id - a.id
      if (!b.deadline) return -1

      return (
        a.deadline.localeCompare(b.deadline) ||
        b.id - a.id
      )
    })

  // 처음에는 6개까지만 표시
  const visibleContests = filteredContests.slice(0, 6)

  // 앞으로 14일 이내 마감되는 공모전
  const soonDate = new Date()
  soonDate.setDate(soonDate.getDate() + 14)

  const soonDateString = getLocalDate(soonDate)

  const upcomingContests = activeContests
    .filter(
      (contest) =>
        contest.deadline !== null &&
        contest.deadline >= today &&
        contest.deadline <= soonDateString
    )
    .sort((a, b) =>
      (a.deadline ?? '').localeCompare(b.deadline ?? '')
    )
    .slice(0, 4)

  function handleRecommend(event: React.FormEvent) {
    event.preventDefault()

    if (interests.length === 0) return

    setRecommendApplied(true)
    setCategory('전체')

    document
      .getElementById('recommended-contests')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
  }

  function clearRecommendation() {
    setMajor('')
    setInterests([])
    setParticipation('all')
    setRecommendApplied(false)
    setCategory('전체')
  }

  const recommendationSummary = [
    major
      ? majorOptions.find((item) => item.value === major)
          ?.label
      : null,
    interests.join(', '),
    participation === 'solo'
      ? '개인 참가'
      : participation === 'team'
        ? '팀 참가'
        : '참가 방식 무관',
  ]
    .filter(Boolean)
    .join(' · ')

  function getRecommendationReason(contest: ContestRecord) {
    if (!recommendApplied) return undefined

    const matchedTags = interests.filter((tag) =>
      (contest.tags ?? []).includes(tag)
    )

    return [
      matchedTags.length > 0
        ? `${matchedTags.join(', ')} 관심 분야`
        : null,
      participation === 'solo'
        ? '개인 참가 조건'
        : participation === 'team'
          ? '팀 참가 조건'
          : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() => navigate('/contests')}
      />

      <main>
        {/* HERO + 맞춤 탐색 폼 */}
        <section className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16 lg:py-14">
          <div>
            <p className="mb-5 text-xs font-semibold tracking-[0.18em] text-[#1F4D3A]">
              YOUR CONTEST GUIDE
            </p>

            <h1 className="word-keep text-[28px] font-bold leading-[1.4] tracking-[-0.03em] sm:text-4xl lg:text-[40px]">
              전공이랑 관심 분야만
              <br />
              알려주세요.
              <br />
              <span className="relative inline-block">
                <span className="relative z-10">
                  지금 낼 수 있는
                </span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-0 right-0 h-[10px] bg-[#F7D774] sm:h-[13px]"
                />
              </span>
              {' '}공모전을
              <br />
              함께 찾아드릴게요.
            </h1>

            <p className="word-keep mt-6 max-w-[530px] text-[15px] leading-8 text-[#565E59] sm:text-[17px]">
              흩어진 공모전 정보를 한곳에서 살펴보고,
              관심 분야와 참가 방식에 맞는 공모전을
              골라보세요.
            </p>

            <Link
              to="/contests"
              className="mt-7 inline-block text-sm font-semibold text-[#1F4D3A] underline decoration-[#1F4D3A] underline-offset-4"
            >
              조건 없이 전체 공모전 보기 →
            </Link>
          </div>

          {/* 추천 폼 */}
          <form
            onSubmit={handleRecommend}
            className="rounded-lg border border-[#D8DDD9] bg-white p-5 sm:p-7"
          >
            <h2 className="text-xl font-bold tracking-[-0.02em]">
              3가지만 고르면 찾아드려요
            </h2>

            <p className="mt-2 text-[13px] leading-6 text-[#565E59]">
              현재 등록된 공모전의 분야 태그와 참가 형태를
              기준으로 찾습니다.
            </p>

            {/* 전공 */}
            <div className="mt-7">
              <label
                htmlFor="major"
                className="mb-3 block text-sm font-semibold"
              >
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  01.
                </span>
                전공 계열
              </label>

              <select
                id="major"
                value={major}
                onChange={(event) => {
                  setMajor(event.target.value)
                  setRecommendApplied(false)
                }}
                className="h-11 w-full rounded-md border border-[#BCC4BF] bg-white px-3 text-sm text-[#1B1F1D]"
              >
                {majorOptions.map((option) => (
                  <option
                    key={option.label}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 관심 분야 */}
            <fieldset className="mt-7">
              <legend className="text-sm font-semibold">
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  02.
                </span>
                관심 분야
                <span className="ml-2 text-xs font-normal text-[#565E59]">
                  복수 선택 가능
                </span>
              </legend>

              <div className="mt-3 flex flex-wrap gap-2">
                {categories
                  .filter((item) => item !== '전체')
                  .map((tag) => {
                    const selected = interests.includes(tag)

                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleInterest(tag)}
                        className={`min-h-10 rounded-md border px-3 py-2 text-[13px] font-semibold transition-colors ${
                          selected
                            ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                            : 'border-[#BCC4BF] bg-white text-[#1B1F1D] hover:border-[#1F4D3A]'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {tag}
                      </button>
                    )
                  })}
              </div>

              {categories.length <= 1 && (
                <p className="mt-3 text-xs text-[#565E59]">
                  공모전 데이터에 분야가 등록되면
                  선택할 수 있습니다.
                </p>
              )}
            </fieldset>

            {/* 참가 형태 */}
            <fieldset className="mt-7">
              <legend className="text-sm font-semibold">
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  03.
                </span>
                참가 방식
              </legend>

              <div className="mt-3 grid grid-cols-3 overflow-hidden rounded-md border border-[#BCC4BF]">
                {[
                  { value: 'solo', label: '개인' },
                  { value: 'team', label: '팀' },
                  { value: 'all', label: '상관없음' },
                ].map((option, index) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={
                      participation === option.value
                    }
                    onClick={() => {
                      setParticipation(
                        option.value as Participation
                      )
                      setRecommendApplied(false)
                    }}
                    className={`h-11 text-sm font-semibold ${
                      index > 0
                        ? 'border-l border-[#BCC4BF]'
                        : ''
                    } ${
                      participation === option.value
                        ? 'bg-[#1F4D3A] text-white'
                        : 'bg-white text-[#565E59]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={interests.length === 0}
              className="mt-8 h-[52px] w-full rounded-md bg-[#1F4D3A] text-base font-semibold text-white transition-colors hover:bg-[#173B2C] disabled:cursor-not-allowed disabled:bg-[#D8DDD9] disabled:text-[#565E59]"
            >
              선택한 조건으로 공모전 찾기 →
            </button>

            {interests.length === 0 && (
              <p className="mt-3 text-center text-xs text-[#565E59]">
                관심 분야를 1개 이상 골라 주세요.
              </p>
            )}
          </form>
        </section>

        {/* 마감 임박 공모전 */}
        <section className="border-y border-[#D8DDD9] bg-white">
          <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-bold tracking-[-0.02em]">
                  곧 마감되는 공모전
                </h2>

                <p className="mt-1 text-xs text-[#565E59]">
                  앞으로 14일 이내 마감 예정
                </p>
              </div>

              <Link
                to="/contests?deadline=soon"
                className="text-sm font-semibold text-[#1F4D3A]"
              >
                마감 임박 전체 보기 →
              </Link>
            </div>

            {upcomingContests.length > 0 ? (
              <div className="mt-5 grid gap-2 lg:grid-cols-2">
                {upcomingContests.map((contest) => {
                  const remaining = getRemainingDays(
                    contest.deadline
                  )

                  return (
                    <Link
                      key={contest.id}
                      to={`/contests/${contest.id}`}
                      className="flex min-w-0 items-center gap-3 rounded-lg border border-[#D8DDD9] bg-[#F5F6F3] px-4 py-3 transition-colors hover:border-[#1F4D3A]"
                    >
                      <span
                        className={`shrink-0 rounded px-2 py-2 font-mono-brand text-xs font-semibold ${
                          remaining !== null &&
                          remaining <= 3
                            ? 'bg-[#F2B705]'
                            : 'bg-[#FDF3D0]'
                        }`}
                      >
                        {remaining === 0
                          ? 'D-DAY'
                          : `D-${remaining}`}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {contest.title}
                        </p>

                        <p className="mt-1 truncate text-xs text-[#565E59]">
                          {contest.organizer || '주최 기관 미정'}
                          {' · '}
                          {contest.deadline} 마감
                        </p>
                      </div>

                      <span className="shrink-0 text-[#1F4D3A]">
                        →
                      </span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <p className="mt-5 rounded-lg border border-[#D8DDD9] bg-[#F5F6F3] px-4 py-5 text-sm text-[#565E59]">
                현재 등록된 공모전 중 14일 이내
                마감 예정인 공모전이 없습니다.
              </p>
            )}
          </div>
        </section>

        {/* 추천 공모전 목록 */}
        <section
          id="recommended-contests"
          className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-12 sm:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.02em] sm:text-[28px]">
                {recommendApplied
                  ? '선택 조건에 맞는 공모전'
                  : '공모전 둘러보기'}
              </h2>

              <p className="mt-2 text-sm leading-6 text-[#565E59]">
                {recommendApplied
                  ? recommendationSummary
                  : `마감되지 않은 공모전 ${activeContests.length}개를 살펴보세요.`}
              </p>

              {recommendApplied && (
                <button
                  type="button"
                  onClick={clearRecommendation}
                  className="mt-2 text-xs font-semibold text-[#1F4D3A] underline underline-offset-4"
                >
                  조건 초기화
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-[#565E59]">
              정렬
              <select
                value={sortMode}
                onChange={(event) =>
                  setSortMode(event.target.value as SortMode)
                }
                className="h-10 rounded-md border border-[#BCC4BF] bg-white px-3 text-sm text-[#1B1F1D]"
              >
                <option value="deadline">마감 빠른 순</option>
                <option value="newest">최근 등록순</option>
              </select>
            </label>
          </div>

          {/* 분야별 탭 */}
          <div className="mt-7 flex gap-5 overflow-x-auto border-b border-[#D8DDD9]">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  category === item
                    ? 'border-[#1F4D3A] text-[#1F4D3A]'
                    : 'border-transparent text-[#565E59] hover:text-[#1F4D3A]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <p className="mt-5 text-xs text-[#565E59]">
            {loading
              ? '공모전을 불러오는 중입니다.'
              : `${filteredContests.length}개의 공모전`}
            {' · '}
            실시간 연결: {realtimeStatus}
          </p>

          {error && (
            <div className="mt-5 rounded-lg border border-[#D8DDD9] bg-white p-5 text-sm text-[#1B1F1D]">
              데이터 조회 오류: {error}
            </div>
          )}

          {!loading && !error && (
            visibleContests.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleContests.map((contest) => (
                  <ContestCard
                    key={contest.id}
                    contest={contest}
                    recommendationReason={
                      getRecommendationReason(contest)
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-[#D8DDD9] bg-white p-8 text-center">
                <p className="font-semibold">
                  현재 조건에 맞는 공모전이 없습니다.
                </p>

                <p className="mt-2 text-sm text-[#565E59]">
                  관심 분야나 참가 방식을 변경해 보세요.
                </p>

                <button
                  type="button"
                  onClick={clearRecommendation}
                  className="mt-5 rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white"
                >
                  전체 공모전 보기
                </button>
              </div>
            )
          )}

          {filteredContests.length > 6 && (
            <div className="mt-8 text-center">
              <Link
                to="/contests"
                className="inline-block rounded-md border border-[#1F4D3A] bg-white px-6 py-3 text-sm font-semibold text-[#1F4D3A] hover:bg-[#F1F5F2]"
              >
                전체 공모전 목록 보기 →
              </Link>
            </div>
          )}

          <p className="mt-6 text-xs leading-6 text-[#565E59]">
            전공은 관련 분야 태그로 연결한 참고 조건입니다.
            정확한 참가 자격과 접수 일정은
            주최 기관의 공식 공고를 확인해 주세요.
          </p>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#D8DDD9] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-7 text-xs text-[#565E59] sm:px-8">
          <p className="font-bold text-[#1F4D3A]">
            공모길잡이
          </p>

          <p>
            여러 곳에 흩어진 공모전 정보를
            쉽게 탐색하고 비교하는 서비스
          </p>

          <p>
            공모전 정보는 변경될 수 있으므로
            지원 전 공식 공고를 확인해 주세요.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default HomePage

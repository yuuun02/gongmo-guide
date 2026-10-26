
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import ContestCard from '../components/ContestCard'
import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

type DeadlineFilter = 'all' | 'open' | 'soon' | 'closed'
type SortOption = 'newest' | 'deadline' | 'prize'
type PrizeFilter =
  | 'all'
  | 'under500'
  | '500to1000'
  | 'over1000'
  | 'unknown'

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function ContestListPage() {
  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // URL 검색어
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') ?? ''

  // 필터 상태
  const [tag, setTag] = useState('전체')
  const [target, setTarget] = useState('전체')
  const [participationType, setParticipationType] = useState('전체')
  const [submissionType, setSubmissionType] = useState('전체')

  const [deadlineFilter, setDeadlineFilter] =
    useState<DeadlineFilter>('all')

  const [prizeFilter, setPrizeFilter] =
    useState<PrizeFilter>('all')

  const [sortOption, setSortOption] =
    useState<SortOption>('newest')

  // 검색어를 URL과 동기화
  function handleSearchChange(value: string) {
    const nextParams = new URLSearchParams(searchParams)

    if (value.trim()) {
      nextParams.set('search', value)
    } else {
      nextParams.delete('search')
    }

    setSearchParams(nextParams, {
      replace: true,
      preventScrollReset: true,
    })
  }

  // Supabase 데이터 조회 + 실시간 갱신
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
            : '데이터를 불러오지 못했습니다.'
        )
      } finally {
        if (active && currentRequest === requestId) {
          setLoading(false)
        }
      }
    }

    void loadContests()

    const channel = supabase
      .channel('contest-list-realtime')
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
        if (status === 'SUBSCRIBED' && active) {
          void loadContests()
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  // 데이터베이스에서 선택지 생성
  const tags = useMemo(() => [
    '전체',
    ...Array.from(
      new Set(
        contests.flatMap((contest) => contest.tags ?? [])
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ], [contests])

  const targets = useMemo(() => [
    '전체',
    ...Array.from(
      new Set(
        contests.flatMap((contest) => contest.target ?? [])
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ], [contests])

  const participationTypes = useMemo(() => [
    '전체',
    ...Array.from(
      new Set(
        contests
          .map((contest) => contest.participation_type)
          .filter((value): value is string => Boolean(value))
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ], [contests])

  const submissionTypes = useMemo(() => [
    '전체',
    ...Array.from(
      new Set(
        contests.flatMap(
          (contest) => contest.submission_type ?? []
        )
      )
    ).sort((a, b) => a.localeCompare(b, 'ko')),
  ], [contests])

  // 검색 및 전체 필터링
  const filteredContests = useMemo(() => {
    const today = getLocalDate(new Date())

    const soonDate = new Date()
    soonDate.setDate(soonDate.getDate() + 14)
    const soon = getLocalDate(soonDate)

    const keyword = search.trim().toLowerCase()

    const result = contests.filter((contest) => {
      // 1. 키워드 검색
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

      // 2. 분야
      const matchesTag =
        tag === '전체' ||
        (contest.tags ?? []).includes(tag)

      // 3. 참가 대상
      const matchesTarget =
        target === '전체' ||
        (contest.target ?? []).includes(target)

      // 4. 참가 형태
      const matchesParticipation =
        participationType === '전체' ||
        contest.participation_type === participationType

      // 5. 제출물 유형
      const matchesSubmission =
        submissionType === '전체' ||
        (contest.submission_type ?? []).includes(submissionType)

      // 6. 접수 마감일
      let matchesDeadline = true

      if (deadlineFilter === 'open') {
        matchesDeadline =
          contest.deadline !== null &&
          contest.deadline >= today &&
          (
            contest.start_date === null ||
            contest.start_date <= today
          )
      }

      if (deadlineFilter === 'soon') {
        matchesDeadline =
          contest.deadline !== null &&
          contest.deadline >= today &&
          contest.deadline <= soon
      }

      if (deadlineFilter === 'closed') {
        matchesDeadline =
          contest.deadline !== null &&
          contest.deadline < today
      }

      // 7. 총상금 범위
      const amount = contest.prize_amount
      let matchesPrize = true

      if (prizeFilter === 'under500') {
        matchesPrize = amount !== null && amount < 5000000
      }

      if (prizeFilter === '500to1000') {
        matchesPrize =
          amount !== null &&
          amount >= 5000000 &&
          amount < 10000000
      }

      if (prizeFilter === 'over1000') {
        matchesPrize = amount !== null && amount >= 10000000
      }

      if (prizeFilter === 'unknown') {
        matchesPrize = amount === null
      }

      return (
        matchesSearch &&
        matchesTag &&
        matchesTarget &&
        matchesParticipation &&
        matchesSubmission &&
        matchesDeadline &&
        matchesPrize
      )
    })

    // 정렬
    return result.sort((a, b) => {
      if (sortOption === 'deadline') {
        if (!a.deadline) return b.deadline ? 1 : 0
        if (!b.deadline) return -1

        return a.deadline.localeCompare(b.deadline)
      }

      if (sortOption === 'prize') {
        return (b.prize_amount ?? -1) - (a.prize_amount ?? -1)
      }

      return b.id - a.id
    })
  }, [
    contests,
    search,
    tag,
    target,
    participationType,
    submissionType,
    deadlineFilter,
    prizeFilter,
    sortOption,
  ])

  // 필터 초기화
  function resetFilters() {
    setSearchParams(new URLSearchParams(), { replace: true })
    setTag('전체')
    setTarget('전체')
    setParticipationType('전체')
    setSubmissionType('전체')
    setDeadlineFilter('all')
    setPrizeFilter('all')
    setSortOption('newest')
  }

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1180px] px-5 py-10">

        <Link to="/" className="text-sm font-medium text-blue-600">
          ← 메인 페이지로 돌아가기
        </Link>

        <div className="mt-8">
          <h1 className="text-3xl font-extrabold text-slate-900">
            공모전 찾기
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            원하는 조건에 맞는 공모전을 검색해 보세요.
          </p>
        </div>

        {/* 검색 및 필터 */}
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

          <input
            type="search"
            value={search}
            onChange={(event) =>
              handleSearchChange(event.target.value)
            }
            placeholder="공모전 제목, 주최 기관, 키워드 검색"
            aria-label="공모전 검색"
            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
          />

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {/* 분야 */}
            <label className="text-sm font-medium text-slate-600">
              분야
              <select
                value={tag}
                onChange={(event) => setTag(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                {tags.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            {/* 참가 대상 */}
            <label className="text-sm font-medium text-slate-600">
              참가 대상
              <select
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                {targets.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            {/* 참가 형태 */}
            <label className="text-sm font-medium text-slate-600">
              참가 형태
              <select
                value={participationType}
                onChange={(event) =>
                  setParticipationType(event.target.value)
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                {participationTypes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            {/* 제출물 */}
            <label className="text-sm font-medium text-slate-600">
              제출물 유형
              <select
                value={submissionType}
                onChange={(event) =>
                  setSubmissionType(event.target.value)
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                {submissionTypes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            {/* 마감일 */}
            <label className="text-sm font-medium text-slate-600">
              접수 마감
              <select
                value={deadlineFilter}
                onChange={(event) =>
                  setDeadlineFilter(
                    event.target.value as DeadlineFilter
                  )
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                <option value="all">전체</option>
                <option value="open">접수 중</option>
                <option value="soon">14일 이내 마감</option>
                <option value="closed">마감된 공모전</option>
              </select>
            </label>

            {/* 총상금 */}
            <label className="text-sm font-medium text-slate-600">
              총상금
              <select
                value={prizeFilter}
                onChange={(event) =>
                  setPrizeFilter(event.target.value as PrizeFilter)
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                <option value="all">전체</option>
                <option value="under500">500만원 미만</option>
                <option value="500to1000">500만~1,000만원 미만</option>
                <option value="over1000">1,000만원 이상</option>
                <option value="unknown">금액 미정</option>
              </select>
            </label>

            {/* 정렬 */}
            <label className="text-sm font-medium text-slate-600">
              정렬 기준
              <select
                value={sortOption}
                onChange={(event) =>
                  setSortOption(event.target.value as SortOption)
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
              >
                <option value="newest">최근 등록순</option>
                <option value="deadline">마감 임박순</option>
                <option value="prize">총상금 높은순</option>
              </select>
            </label>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              필터 초기화
            </button>
          </div>
        </section>

        {/* 검색 결과 */}
        <section className="mt-10">
          <h2 className="text-2xl font-bold text-slate-900">
            검색 결과
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            총 {filteredContests.length}개의 공모전
          </p>

          {loading && (
            <p className="py-12 text-center text-slate-500">
              데이터를 불러오는 중입니다...
            </p>
          )}

          {error && (
            <p className="mt-6 rounded-xl bg-red-50 p-5 text-red-600">
              데이터 조회 오류: {error}
            </p>
          )}

          {!loading && !error && (
            filteredContests.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredContests.map((contest) => (
                  <ContestCard
                    key={contest.id}
                    contest={contest}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-xl bg-white p-12 text-center">
                <p className="font-semibold text-slate-800">
                  검색 결과가 없습니다.
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  다른 검색어나 필터 조건을 선택해 보세요.
                </p>
              </div>
            )
          )}
        </section>
      </main>
    </div>
  )
}

export default ContestListPage

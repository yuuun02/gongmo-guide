
import { useEffect, useMemo, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router'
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

type FilterOption = {
  value: string
  label: string
}

type FilterConfig = {
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
}

const MAX_COMPARE = 3

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function makeOptions(values: string[]): FilterOption[] {
  const unique = Array.from(new Set(values.filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'ko'))

  return [
    { value: '전체', label: '전체' },
    ...unique.map((value) => ({
      value,
      label: value,
    })),
  ]
}

function ContestListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 검색
  const search = searchParams.get('search') ?? ''

  // 기존 필터
  const [tag, setTag] = useState('전체')
  const [target, setTarget] = useState('전체')
  const [participationType, setParticipationType] = useState('전체')
  const [submissionType, setSubmissionType] = useState('전체')

  const [prizeFilter, setPrizeFilter] =
    useState<PrizeFilter>('all')

  const [sortOption, setSortOption] =
    useState<SortOption>('newest')

  // NEW: 마감 필터를 URL에서 읽음
  const deadlineParam = searchParams.get('deadline')

  const deadlineFilter: DeadlineFilter =
    deadlineParam === 'open' ||
    deadlineParam === 'soon' ||
    deadlineParam === 'closed'
      ? deadlineParam
      : 'all'

  // 마감된 공모전 포함 여부
  const includeClosed =
  searchParams.get('includeClosed') === 'true' ||
  deadlineFilter === 'closed'

  // 비교 선택
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  function toggleCompare(id: number) {
    setSelectedIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id)
      }

      if (previous.length >= MAX_COMPARE) {
        return previous
      }

      return [...previous, id]
    })
  }

  const selectedContests = selectedIds.flatMap((id) => {
    const contest = contests.find((item) => item.id === id)
    return contest ? [contest] : []
  })

  function goToCompare() {
    if (selectedIds.length === 0) return

    navigate(`/compare?ids=${selectedIds.join(',')}`)
  }

  // URL 검색어 변경
  function handleSearchChange(value: string) {
    const params = new URLSearchParams(searchParams)

    if (value.trim()) {
      params.set('search', value)
    } else {
      params.delete('search')
    }

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    })
  }

  // NEW: 마감 필터 선택 시 URL도 변경
  function handleDeadlineFilterChange(value: string) {
    const params = new URLSearchParams(searchParams)

    if (value === 'all') {
      params.delete('deadline')
    } else {
      params.set('deadline', value)
    }

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    })
  }

  function handleIncludeClosedChange(checked: boolean) {
  const params = new URLSearchParams(searchParams)

  if (checked) {
    params.set('includeClosed', 'true')
  } else {
    params.delete('includeClosed')

    if (deadlineFilter === 'closed') {
      params.delete('deadline')
    }
  }

  setSearchParams(params, {
    replace: true,
    preventScrollReset: true,
  })
}

  // Supabase 데이터 조회 및 실시간 갱신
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

        setSelectedIds((previous) =>
          previous.filter((id) =>
            data.some((contest) => contest.id === id)
          )
        )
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

  // DB 기반 필터 목록
  const tags = useMemo(
    () => makeOptions(
      contests.flatMap((c) => c.tags ?? [])
    ),
    [contests]
  )

  const targets = useMemo(
    () => makeOptions(
      contests.flatMap((c) => c.target ?? [])
    ),
    [contests]
  )

  const participationTypes = useMemo(
    () => makeOptions(
      contests.flatMap((c) =>
        c.participation_type ? [c.participation_type] : []
      )
    ),
    [contests]
  )

  const submissionTypes = useMemo(
    () => makeOptions(
      contests.flatMap((c) => c.submission_type ?? [])
    ),
    [contests]
  )

  // 검색 및 필터링
  const filteredContests = useMemo(() => {
    const today = getLocalDate(new Date())

    const soonDate = new Date()
    soonDate.setDate(soonDate.getDate() + 14)
    const soon = getLocalDate(soonDate)

    const keyword = search.trim().toLowerCase()

    const result = contests.filter((contest) => {
      const isClosed =
        contest.deadline !== null &&
        contest.deadline < today

      // 마감된 공모전은 기본적으로 제외
      if (!includeClosed && isClosed) {
        return false
      }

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

      const matchesTag =
        tag === '전체' ||
        (contest.tags ?? []).includes(tag)

      const matchesTarget =
        target === '전체' ||
        (contest.target ?? []).includes(target)

      const matchesParticipation =
        participationType === '전체' ||
        contest.participation_type === participationType

      const matchesSubmission =
        submissionType === '전체' ||
        (contest.submission_type ?? []).includes(submissionType)

      let matchesDeadline = true

      // NEW: 메인 통계와 동일한 '접수 중' 판정
      if (deadlineFilter === 'open') {
        matchesDeadline =
          contest.start_date !== null &&
          contest.deadline !== null &&
          contest.start_date <= today &&
          contest.deadline >= today
      }

      if (deadlineFilter === 'soon') {
        matchesDeadline =
          contest.deadline !== null &&
          contest.deadline >= today &&
          contest.deadline <= soon
      }

      if (deadlineFilter === 'closed') {
        matchesDeadline = isClosed
      }

      const amount = contest.prize_amount
      let matchesPrize = true

      if (prizeFilter === 'under500') {
        matchesPrize =
          amount !== null &&
          amount < 5000000
      }

      if (prizeFilter === '500to1000') {
        matchesPrize =
          amount !== null &&
          amount >= 5000000 &&
          amount < 10000000
      }

      if (prizeFilter === 'over1000') {
        matchesPrize =
          amount !== null &&
          amount >= 10000000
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
    includeClosed,
  ])

  const filters: FilterConfig[] = [
    {
      label: '분야',
      value: tag,
      options: tags,
      onChange: setTag,
    },
    {
      label: '참가 대상',
      value: target,
      options: targets,
      onChange: setTarget,
    },
    {
      label: '참가 형태',
      value: participationType,
      options: participationTypes,
      onChange: setParticipationType,
    },
    {
      label: '제출물 유형',
      value: submissionType,
      options: submissionTypes,
      onChange: setSubmissionType,
    },
    {
      label: '접수 마감',
      value: deadlineFilter,
      options: [
        { value: 'all', label: '전체' },
        { value: 'open', label: '접수 중' },
        { value: 'soon', label: '14일 이내 마감' },
        ...(includeClosed
          ? [{ value: 'closed', label: '마감된 공모전만' }]
          : []),
      ],
      onChange: handleDeadlineFilterChange,
    },
    {
      label: '총상금',
      value: prizeFilter,
      options: [
        { value: 'all', label: '전체' },
        { value: 'under500', label: '500만원 미만' },
        { value: '500to1000', label: '500만~1,000만원 미만' },
        { value: 'over1000', label: '1,000만원 이상' },
        { value: 'unknown', label: '금액 미정' },
      ],
      onChange: (value) =>
        setPrizeFilter(value as PrizeFilter),
    },
    {
      label: '정렬 기준',
      value: sortOption,
      options: [
        { value: 'newest', label: '최근 등록순' },
        { value: 'deadline', label: '마감 임박순' },
        { value: 'prize', label: '총상금 높은순' },
      ],
      onChange: (value) =>
        setSortOption(value as SortOption),
    },
  ]

  function resetFilters() {
    setSearchParams(new URLSearchParams(), { replace: true })
    setTag('전체')
    setTarget('전체')
    setParticipationType('전체')
    setSubmissionType('전체')
    setPrizeFilter('all')
    setSortOption('newest')
  }

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main
        className={`mx-auto max-w-[1180px] px-5 py-10 ${
          selectedIds.length > 0 ? 'pb-64' : ''
        }`}
      >
        <Link
          to="/"
          className="text-sm font-medium text-blue-600"
        >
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
            {filters.map((filter) => (
              <label
                key={filter.label}
                className="text-sm font-medium text-slate-600"
              >
                {filter.label}

                <select
                  value={filter.value}
                  onChange={(event) =>
                    filter.onChange(event.target.value)
                  }
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3"
                >
                  {filter.options.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          {/* 마감 공모전 포함 체크박스 */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeClosed}
                onChange={(event) =>
                  handleIncludeClosedChange(event.target.checked)
                }
                className="h-4 w-4 cursor-pointer accent-blue-600"
              />

              마감된 공모전도 포함하기
            </label>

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
            {!includeClosed && ' · 마감된 공모전 제외'}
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
                    selected={selectedIds.includes(contest.id)}
                    onToggleCompare={toggleCompare}
                    compareDisabled={
                      selectedIds.length >= MAX_COMPARE &&
                      !selectedIds.includes(contest.id)
                    }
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

      {/* 기존 비교 선택 패널 */}
      {selectedIds.length > 0 && (
        <aside className="fixed inset-x-0 bottom-0 z-50 border-t border-blue-200 bg-white p-4 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
          <div className="mx-auto max-w-[1180px]">

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">
                  비교할 공모전
                </p>

                <p className="text-sm text-slate-500">
                  {selectedIds.length} / {MAX_COMPARE}개 선택
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600"
              >
                선택 초기화
              </button>
            </div>

            <div className="mt-3 flex max-h-24 flex-wrap gap-2 overflow-y-auto">
              {selectedContests.map((contest) => (
                <div
                  key={contest.id}
                  className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700"
                >
                  <span>{contest.title}</span>

                  <button
                    type="button"
                    onClick={() => toggleCompare(contest.id)}
                    aria-label={`${contest.title} 선택 해제`}
                    className="font-bold"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={goToCompare}
              className="mt-4 w-full cursor-pointer rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
            >
              선택한 공모전 비교하기 ({selectedIds.length}개) →
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}

export default ContestListPage

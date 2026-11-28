
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router'

import Header from '../components/Header'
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

function isClosedContest(
  contest: ContestRecord,
  today: string
) {
  return (
    contest.deadline !== null &&
    contest.deadline < today
  )
}

function makeOptions(values: string[]): FilterOption[] {
  const unique = Array.from(
    new Set(values.filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'ko'))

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

  const [searchParams, setSearchParams] =
    useSearchParams()

  const [contests, setContests] =
    useState<ContestRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const today = getLocalDate(new Date())

  // 검색어를 URL과 별도의 상태로 관리
  // 한글 조합 중에는 URL을 변경하지 않음
  const urlSearch =
    searchParams.get('search') ?? ''

  const [searchInput, setSearchInput] =
    useState(urlSearch)

  // 다른 페이지에서 검색어를 전달하거나
  // 브라우저 뒤로 가기를 사용한 경우 동기화
  useEffect(() => {
    setSearchInput(urlSearch)
  }, [urlSearch])

  // 검색 버튼 또는 Enter를 누를 때만 URL 갱신
  function handleSearchSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    const keyword = searchInput.trim()

    const params = new URLSearchParams(
      searchParams
    )

    if (keyword) {
      params.set('search', keyword)
    } else {
      params.delete('search')
    }

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    })
  }

  // 필터 상태
  const [tag, setTag] = useState('전체')
  const [target, setTarget] = useState('전체')

  const [
    participationType,
    setParticipationType,
  ] = useState('전체')

  const [
    submissionType,
    setSubmissionType,
  ] = useState('전체')

  const [prizeFilter, setPrizeFilter] =
    useState<PrizeFilter>('all')

  const [sortOption, setSortOption] =
    useState<SortOption>('newest')

  // 모바일 추가 필터
  const [showMoreFilters, setShowMoreFilters] =
    useState(false)

  const deadlineParam =
    searchParams.get('deadline')

  const deadlineFilter: DeadlineFilter =
    deadlineParam === 'open' ||
    deadlineParam === 'soon' ||
    deadlineParam === 'closed'
      ? deadlineParam
      : 'all'

  const includeClosed =
    searchParams.get('includeClosed') === 'true' ||
    deadlineFilter === 'closed'

  // 비교 선택
  const [selectedIds, setSelectedIds] =
    useState<number[]>([])

  const selectedContests = useMemo(() => {
    return selectedIds.flatMap((id) => {
      const contest = contests.find(
        (item) => item.id === id
      )

      if (!contest) return []

      if (
        !includeClosed &&
        isClosedContest(contest, today)
      ) {
        return []
      }

      return [contest]
    })
  }, [
    selectedIds,
    contests,
    includeClosed,
    today,
  ])

  const validSelectedIds =
    selectedContests.map(
      (contest) => contest.id
    )

  const selectedCount =
    validSelectedIds.length

  // 마감 포함 해제 시 비교 선택 정리
  useEffect(() => {
    if (includeClosed) return

    setSelectedIds((previous) => {
      const next = previous.filter((id) => {
        const contest = contests.find(
          (item) => item.id === id
        )

        return (
          contest !== undefined &&
          !isClosedContest(contest, today)
        )
      })

      return next.length === previous.length
        ? previous
        : next
    })
  }, [includeClosed, contests, today])

  function toggleCompare(id: number) {
    setSelectedIds((previous) => {
      const validPrevious = previous.filter(
        (selectedId) => {
          const contest = contests.find(
            (item) => item.id === selectedId
          )

          return (
            contest !== undefined &&
            (
              includeClosed ||
              !isClosedContest(contest, today)
            )
          )
        }
      )

      if (validPrevious.includes(id)) {
        return validPrevious.filter(
          (selectedId) => selectedId !== id
        )
      }

      if (validPrevious.length >= MAX_COMPARE) {
        return validPrevious
      }

      const contest = contests.find(
        (item) => item.id === id
      )

      if (
        !contest ||
        (
          !includeClosed &&
          isClosedContest(contest, today)
        )
      ) {
        return validPrevious
      }

      return [...validPrevious, id]
    })
  }

  function goToCompare() {
    if (validSelectedIds.length === 0) return

    navigate(
      `/compare?ids=${validSelectedIds.join(',')}`
    )
  }

  // 접수 마감 필터
  function handleDeadlineFilterChange(
    value: string
  ) {
    const params = new URLSearchParams(
      searchParams
    )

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

  // 마감된 공모전 포함
  function handleIncludeClosedChange(
    checked: boolean
  ) {
    const params = new URLSearchParams(
      searchParams
    )

    if (checked) {
      params.set('includeClosed', 'true')
    } else {
      params.delete('includeClosed')

      if (deadlineFilter === 'closed') {
        params.delete('deadline')
      }

      setSelectedIds((previous) =>
        previous.filter((id) => {
          const contest = contests.find(
            (item) => item.id === id
          )

          return (
            contest !== undefined &&
            !isClosedContest(contest, today)
          )
        })
      )
    }

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    })
  }

  // Supabase 조회 및 실시간 갱신
  useEffect(() => {
    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const data = await getContests()

        if (
          !active ||
          currentRequest !== requestId
        ) {
          return
        }

        setContests(data)
        setError(null)

        setSelectedIds((previous) => {
          const next = previous.filter((id) =>
            data.some(
              (contest) => contest.id === id
            )
          )

          return next.length === previous.length
            ? previous
            : next
        })
      } catch (err) {
        if (
          !active ||
          currentRequest !== requestId
        ) {
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : '데이터를 불러오지 못했습니다.'
        )
      } finally {
        if (
          active &&
          currentRequest === requestId
        ) {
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
        if (
          status === 'SUBSCRIBED' &&
          active
        ) {
          void loadContests()
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  // DB 기반 필터 선택지
  const tags = useMemo(
    () =>
      makeOptions(
        contests.flatMap(
          (contest) => contest.tags ?? []
        )
      ),
    [contests]
  )

  const targets = useMemo(
    () =>
      makeOptions(
        contests.flatMap(
          (contest) => contest.target ?? []
        )
      ),
    [contests]
  )

  const participationTypes = useMemo(
    () =>
      makeOptions(
        contests.flatMap((contest) =>
          contest.participation_type
            ? [contest.participation_type]
            : []
        )
      ),
    [contests]
  )

  const submissionTypes = useMemo(
    () =>
      makeOptions(
        contests.flatMap(
          (contest) =>
            contest.submission_type ?? []
        )
      ),
    [contests]
  )

  // 검색 및 복합 필터
  // 입력 중인 검색어를 직접 사용
  const filteredContests = useMemo(() => {
    const soonDate = new Date()

    soonDate.setDate(
      soonDate.getDate() + 14
    )

    const soon = getLocalDate(soonDate)

    const keyword =
      searchInput.trim().toLowerCase()

    const result = contests.filter(
      (contest) => {
        const isClosed = isClosedContest(
          contest,
          today
        )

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

        const matchesSearch =
          searchableText.includes(keyword)

        const matchesTag =
          tag === '전체' ||
          (contest.tags ?? []).includes(tag)

        const matchesTarget =
          target === '전체' ||
          (contest.target ?? []).includes(
            target
          )

        const matchesParticipation =
          participationType === '전체' ||
          contest.participation_type ===
            participationType

        const matchesSubmission =
          submissionType === '전체' ||
          (
            contest.submission_type ?? []
          ).includes(submissionType)

        let matchesDeadline = true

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

        const amount =
          contest.prize_amount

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
      }
    )

    return result.sort((a, b) => {
      if (sortOption === 'deadline') {
        if (!a.deadline) {
          return b.deadline ? 1 : 0
        }

        if (!b.deadline) return -1

        return a.deadline.localeCompare(
          b.deadline
        )
      }

      if (sortOption === 'prize') {
        return (
          (b.prize_amount ?? -1) -
          (a.prize_amount ?? -1)
        )
      }

      return b.id - a.id
    })
  }, [
    contests,
    today,
    searchInput,
    tag,
    target,
    participationType,
    submissionType,
    deadlineFilter,
    prizeFilter,
    sortOption,
    includeClosed,
  ])

  // 필터 설정
  const filters: FilterConfig[] = [
    {
      label: '분야',
      value: tag,
      options: tags,
      onChange: setTag,
    },
    {
      label: '접수 마감',
      value: deadlineFilter,
      options: [
        { value: 'all', label: '전체' },
        { value: 'open', label: '접수 중' },
        {
          value: 'soon',
          label: '14일 이내 마감',
        },
        ...(
          includeClosed
            ? [
                {
                  value: 'closed',
                  label: '마감된 공모전만',
                },
              ]
            : []
        ),
      ],
      onChange: handleDeadlineFilterChange,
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
      label: '총상금',
      value: prizeFilter,
      options: [
        { value: 'all', label: '전체' },
        {
          value: 'under500',
          label: '500만원 미만',
        },
        {
          value: '500to1000',
          label: '500만~1,000만원 미만',
        },
        {
          value: 'over1000',
          label: '1,000만원 이상',
        },
        {
          value: 'unknown',
          label: '금액 미정',
        },
      ],
      onChange: (value) =>
        setPrizeFilter(
          value as PrizeFilter
        ),
    },
    {
      label: '정렬 기준',
      value: sortOption,
      options: [
        {
          value: 'newest',
          label: '최근 등록순',
        },
        {
          value: 'deadline',
          label: '마감 임박순',
        },
        {
          value: 'prize',
          label: '총상금 높은순',
        },
      ],
      onChange: (value) =>
        setSortOption(
          value as SortOption
        ),
    },
  ]

  const advancedFilterCount = [
    target !== '전체',
    participationType !== '전체',
    submissionType !== '전체',
    prizeFilter !== 'all',
    sortOption !== 'newest',
  ].filter(Boolean).length

  function resetFilters() {
    setSearchInput('')

    setSearchParams(
      new URLSearchParams(),
      { replace: true }
    )

    setTag('전체')
    setTarget('전체')
    setParticipationType('전체')
    setSubmissionType('전체')
    setPrizeFilter('all')
    setSortOption('newest')
    setShowMoreFilters(false)

    setSelectedIds((previous) =>
      previous.filter((id) => {
        const contest = contests.find(
          (item) => item.id === id
        )

        return (
          contest !== undefined &&
          !isClosedContest(contest, today)
        )
      })
    )
  }

  const filterSelectClass =
    'mt-2 h-11 w-full min-w-0 rounded-md border border-[#BCC4BF] bg-white px-3 text-sm text-[#1B1F1D] outline-none focus:border-[#1F4D3A]'

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() =>
          navigate('/contests')
        }
      />

      <main
        className={`mx-auto max-w-[1200px] px-4 pt-8 sm:px-8 sm:pt-12 ${
          selectedCount > 0
            ? 'pb-[380px] sm:pb-72'
            : 'pb-20'
        }`}
      >
        {/* 페이지 제목 */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F4D3A] hover:underline"
          >
            ← 메인 페이지로 돌아가기
          </Link>

          <div className="mt-8">
            <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#1F4D3A]">
              EXPLORE CONTESTS
            </p>

            <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[36px]">
              공모전 찾기
            </h1>

            <p className="mt-3 text-sm leading-7 text-[#565E59] sm:text-[15px]">
              관심 분야부터 참가 조건까지,
              나에게 맞는 공모전을 찾아보세요.
            </p>
          </div>
        </div>

        {/* 검색 및 필터 */}
        <section className="mt-8 rounded-lg border border-[#D8DDD9] bg-white p-4 sm:p-7">

          {/* 검색창: 입력 중 URL 변경 없음 */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="flex h-12 items-center gap-3 rounded-md border border-[#BCC4BF] bg-white px-4 focus-within:border-[#1F4D3A]"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#565E59"
              strokeWidth="1.8"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 5 5" />
            </svg>

            <input
              type="search"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(
                  event.target.value
                )
              }
              placeholder="공모전 제목, 주최 기관, 키워드 검색"
              aria-label="공모전 검색"
              className="min-w-0 flex-1 bg-transparent text-sm text-[#1B1F1D] outline-none placeholder:text-[#87908A]"
            />

            <button
              type="submit"
              className="shrink-0 rounded bg-[#1F4D3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173B2C]"
            >
              검색
            </button>
          </form>

          {/* 필터 */}
          <div
            id="contest-filters"
            className="mt-5 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 sm:gap-y-5 lg:grid-cols-4"
          >
            {filters.map(
              (filter, index) => (
                <label
                  key={filter.label}
                  className={`min-w-0 text-xs font-semibold text-[#565E59] sm:text-sm ${
                    index >= 2 &&
                    !showMoreFilters
                      ? 'hidden sm:block'
                      : 'block'
                  }`}
                >
                  {filter.label}

                  <select
                    value={filter.value}
                    onChange={(event) =>
                      filter.onChange(
                        event.target.value
                      )
                    }
                    className={
                      filterSelectClass
                    }
                  >
                    {filter.options.map(
                      (option) => (
                        <option
                          key={option.value}
                          value={option.value}
                        >
                          {option.label}
                        </option>
                      )
                    )}
                  </select>
                </label>
              )
            )}
          </div>

          {/* 모바일 추가 필터 */}
          <button
            type="button"
            aria-expanded={
              showMoreFilters
            }
            aria-controls="contest-filters"
            onClick={() =>
              setShowMoreFilters(
                (previous) => !previous
              )
            }
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-[#BCC4BF] bg-[#F1F5F2] px-4 py-3 text-sm font-semibold text-[#1F4D3A] sm:hidden"
          >
            {showMoreFilters
              ? '추가 필터 접기'
              : '추가 필터 보기'}

            {advancedFilterCount > 0 && (
              <span className="rounded bg-[#1F4D3A] px-2 py-0.5 text-xs text-white">
                {advancedFilterCount}개 적용
              </span>
            )}

            <span aria-hidden="true">
              {showMoreFilters
                ? '⌃'
                : '⌄'}
            </span>
          </button>

          {/* 마감 포함 및 초기화 */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DDD9] pt-5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#565E59] sm:text-sm">
              <input
                type="checkbox"
                checked={includeClosed}
                onChange={(event) =>
                  handleIncludeClosedChange(
                    event.target.checked
                  )
                }
                className="h-4 w-4 shrink-0 cursor-pointer accent-[#1F4D3A]"
              />

              마감된 공모전도 포함하기
            </label>

            <button
              type="button"
              onClick={resetFilters}
              className="shrink-0 rounded-md border border-[#BCC4BF] bg-white px-4 py-2.5 text-xs font-semibold text-[#565E59] transition-colors hover:border-[#1F4D3A] hover:text-[#1F4D3A] sm:text-sm"
            >
              필터 초기화
            </button>
          </div>
        </section>

        {/* 검색 결과 */}
        <section className="mt-10 sm:mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
                검색 결과
              </h2>

              <p
                aria-live="polite"
                className="mt-2 text-sm text-[#565E59]"
              >
                총 {filteredContests.length}개의 공모전
                {!includeClosed &&
                  ' · 마감된 공모전 제외'}
              </p>
            </div>

            <span className="text-xs text-[#565E59]">
              최대 3개까지 비교할 수 있습니다.
            </span>
          </div>

          {loading && (
            <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center text-sm text-[#565E59]">
              공모전 정보를 불러오는 중입니다...
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm">
              데이터 조회 오류: {error}
            </div>
          )}

          {!loading && !error && (
            filteredContests.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredContests.map(
                  (contest) => (
                    <ContestCard
                      key={contest.id}
                      contest={contest}
                      selected={
                        validSelectedIds.includes(
                          contest.id
                        )
                      }
                      onToggleCompare={
                        toggleCompare
                      }
                      compareDisabled={
                        selectedCount >= MAX_COMPARE &&
                        !validSelectedIds.includes(
                          contest.id
                        )
                      }
                    />
                  )
                )}
              </div>
            ) : (
              <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white px-6 py-12 text-center">
                <p className="font-semibold">
                  조건에 맞는 공모전이 없습니다.
                </p>

                <p className="mt-2 text-sm text-[#565E59]">
                  검색어 또는 필터 조건을 변경해 보세요.
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#173B2C]"
                >
                  전체 공모전 보기
                </button>
              </div>
            )
          )}
        </section>
      </main>

      {/* 비교 선택 패널 */}
      {selectedCount > 0 && (
        <aside className="fixed inset-x-0 bottom-0 z-50 border-t border-[#1F4D3A] bg-white p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:p-4">
          <div className="mx-auto max-w-[1200px]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">
                  비교할 공모전
                </h2>

                <p className="mt-1 font-mono-brand text-xs text-[#565E59]">
                  {selectedCount} / {MAX_COMPARE}개 선택
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedIds([])
                }
                className="shrink-0 rounded-md border border-[#BCC4BF] px-3 py-2 text-xs font-semibold text-[#565E59] sm:text-sm"
              >
                선택 초기화
              </button>
            </div>

            <div className="mt-3 grid max-h-[40dvh] grid-cols-1 gap-2 overflow-y-auto sm:flex sm:flex-wrap">
              {selectedContests.map(
                (contest) => (
                  <div
                    key={contest.id}
                    className="flex min-w-0 items-start justify-between gap-2 rounded-md border border-[#D8DDD9] bg-[#F1F5F2] px-3 py-2 text-[#1F4D3A]"
                  >
                    <span className="min-w-0 flex-1 break-words text-xs font-medium leading-5 sm:text-sm">
                      {contest.title}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        toggleCompare(
                          contest.id
                        )
                      }
                      aria-label={`${contest.title} 선택 해제`}
                      className="shrink-0 px-1 text-base font-bold leading-5"
                    >
                      ×
                    </button>
                  </div>
                )
              )}
            </div>

            <button
              type="button"
              onClick={goToCompare}
              className="mt-3 h-[52px] w-full rounded-md bg-[#1F4D3A] px-4 text-sm font-semibold text-white hover:bg-[#173B2C] sm:mt-4 sm:text-base"
            >
              선택한 공모전 비교하기 ({selectedCount}개) →
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}

export default ContestListPage

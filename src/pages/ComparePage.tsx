
import { useEffect, useMemo, useState } from 'react'
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router'

import Header from '../components/Header'
import { supabase } from '../lib/supabase'
import type { ContestRecord } from '../lib/contests'
import {
  getContestMetrics,
  getCompareHighlights,
} from '../lib/contestAnalysis'

type CompareGroup =
  | 'basic'
  | 'schedule'
  | 'submission'
  | 'award'

type ComparisonField = {
  label: string
  group: CompareGroup
  get: (contest: ContestRecord) => string
}

const COMPARE_GROUPS: {
  id: CompareGroup
  label: string
}[] = [
  { id: 'basic', label: '기본 정보' },
  { id: 'schedule', label: '일정·접수' },
  { id: 'submission', label: '제출 조건' },
  { id: 'award', label: '시상·상금' },
]

const COMPARE_LABELS = ['A', 'B', 'C']

function display(value: string | null | undefined) {
  return value?.trim() || '정보 없음'
}

function displayArray(value: string[] | null) {
  return value?.length
    ? value.join(', ')
    : '정보 없음'
}

function getOfficialUrl(url: string | null) {
  return url && /^https?:\/\//i.test(url)
    ? url
    : null
}

// 기존 상세 비교 항목 유지
const comparisonFields: ComparisonField[] = [
  {
    label: '주최 기관',
    group: 'basic',
    get: (c) => display(c.organizer),
  },
  {
    label: '공모 분야',
    group: 'basic',
    get: (c) => displayArray(c.tags),
  },
  {
    label: '참가 대상',
    group: 'basic',
    get: (c) => displayArray(c.target),
  },
  {
    label: '참가 형태',
    group: 'basic',
    get: (c) => display(c.participation_type),
  },
  {
    label: '세부 참가 자격',
    group: 'basic',
    get: (c) => display(c.eligibility_details),
  },
  {
    label: '참가 지역',
    group: 'basic',
    get: (c) => display(c.region),
  },
  {
    label: '접수 시작일',
    group: 'schedule',
    get: (c) => display(c.start_date),
  },
  {
    label: '접수 마감일',
    group: 'schedule',
    get: (c) => display(c.deadline),
  },
  {
    label: '접수 상태',
    group: 'schedule',
    get: (c) => getContestMetrics(c).status,
  },
  {
    label: '마감까지 남은 기간',
    group: 'schedule',
    get: (c) => getContestMetrics(c).daysText,
  },
  {
    label: '제출물 유형',
    group: 'submission',
    get: (c) => displayArray(c.submission_type),
  },
  {
    label: '제출물 유형 수',
    group: 'submission',
    get: (c) => {
      const count =
        getContestMetrics(c).submissionCount

      return count === null
        ? '정보 없음'
        : `${count}종`
    },
  },
  {
    label: '제출 조건',
    group: 'submission',
    get: (c) => display(c.submission_requirements),
  },
  {
    label: '시상 내역',
    group: 'award',
    get: (c) => display(c.prize),
  },
  {
    label: '총상금',
    group: 'award',
    get: (c) =>
      c.prize_amount === null
        ? '정보 없음'
        : `${c.prize_amount.toLocaleString('ko-KR')}원`,
  },
  {
    label: '참가 비용',
    group: 'award',
    get: (c) => display(c.participation_fee),
  },
]

function ComparePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const rawIds = searchParams.get('ids') ?? ''

  // URL에서 공모전 ID 최대 3개 추출
  const ids = useMemo(() => {
    return Array.from(
      new Set(
        rawIds
          .split(',')
          .map((value) => value.trim())
          .filter((value) => /^[1-9]\d*$/.test(value))
          .map(Number)
          .filter(Number.isSafeInteger)
      )
    ).slice(0, 3)
  }, [rawIds])

  const [contests, setContests] =
    useState<ContestRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  // 모바일 비교 항목
  const [activeGroup, setActiveGroup] =
    useState<CompareGroup>('basic')

  // Supabase 조회 및 실시간 갱신
  useEffect(() => {
    if (ids.length === 0) return

    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const {
          data,
          error: queryError,
        } = await supabase
          .from('contests')
          .select('*')
          .in('id', ids)

        if (queryError) {
          throw new Error(queryError.message)
        }

        if (
          !active ||
          currentRequest !== requestId
        ) {
          return
        }

        const records =
          (data ?? []) as ContestRecord[]

        // 사용자가 선택한 순서 유지
        const ordered = ids.flatMap((id) => {
          const contest = records.find(
            (item) => item.id === id
          )

          return contest ? [contest] : []
        })

        setContests(ordered)
        setError(null)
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
            : '공모전 정보를 불러오지 못했습니다.'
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

    setLoading(true)
    setError(null)
    setContests([])

    void loadContests()

    const channel = supabase
      .channel('contest-compare-realtime')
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
  }, [ids])

  // 기존 자동 비교 분석 유지
  const highlights = getCompareHighlights(contests)

  const missingIds = ids.filter(
    (id) =>
      !contests.some(
        (contest) => contest.id === id
      )
  )

  const closedContests = contests.filter(
    (contest) =>
      getContestMetrics(contest).status === '마감'
  )

  const mobileFields = comparisonFields.filter(
    (field) => field.group === activeGroup
  )

  const activeGroupLabel =
    COMPARE_GROUPS.find(
      (group) => group.id === activeGroup
    )?.label ?? '기본 정보'

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">

      {/* 공통 헤더 */}
      <Header
        onFindContests={() => navigate('/contests')}
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">

        {/* 상단 내비게이션 */}
        <Link
          to="/contests"
          className="inline-block text-sm font-semibold text-[#1F4D3A] hover:underline"
        >
          ← 공모전 목록으로 돌아가기
        </Link>

        {/* 페이지 제목 */}
        <header className="mt-8">
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#1F4D3A]">
            COMPARE CONTESTS
          </p>

          <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[36px]">
            공모전 비교하기
          </h1>

          <p className="word-keep mt-3 text-sm leading-7 text-[#565E59] sm:text-[15px]">
            선택한 공모전의 참가 조건과
            주요 정보를 한눈에 비교해 보세요.
          </p>
        </header>

        {/* 비교 대상이 없을 때 */}
        {ids.length === 0 ? (
          <div className="mt-10 rounded-lg border border-[#D8DDD9] bg-white px-5 py-12 text-center">
            <p className="font-semibold">
              비교할 공모전이 선택되지 않았습니다.
            </p>

            <p className="mt-2 text-sm text-[#565E59]">
              공모전 목록에서 최대 3개를
              선택할 수 있습니다.
            </p>

            <Link
              to="/contests"
              className="mt-6 inline-block rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#173B2C]"
            >
              공모전 선택하러 가기 →
            </Link>
          </div>
        ) : loading ? (
          <div className="mt-10 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center text-sm text-[#565E59]">
            비교 정보를 불러오는 중입니다...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-10 rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm text-[#1B1F1D]"
          >
            데이터 조회 오류: {error}
          </div>
        ) : (
          <>
            {/* 조회 불가 공모전 */}
            {missingIds.length > 0 && (
              <div
                role="alert"
                className="mt-7 rounded-lg border border-[#D8DDD9] bg-white p-5"
              >
                <p className="font-bold text-[#1B1F1D]">
                  일부 공모전을 조회할 수 없습니다.
                </p>

                <p className="word-keep mt-2 text-sm leading-6 text-[#565E59]">
                  공모전 ID {missingIds.join(', ')}번은
                  삭제되었거나 현재 조회할 수 없습니다.
                  조회 가능한 공모전만 비교합니다.
                </p>
              </div>
            )}

            {/* 마감 공모전 안내 */}
            {closedContests.length > 0 && (
              <div
                role="status"
                className="mt-7 rounded-lg border border-[#D8DDD9] bg-[#F1F5F2] p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#E4EDE7] px-2 py-1 text-xs font-semibold text-[#1F4D3A]">
                    마감 안내
                  </span>

                  <p className="text-sm font-bold">
                    마감된 공모전이 포함되어 있습니다.
                  </p>
                </div>

                <p className="word-keep mt-3 text-sm leading-6 text-[#565E59]">
                  {closedContests
                    .map((contest) => contest.title)
                    .join(', ')}
                </p>

                <p className="mt-2 text-xs leading-5 text-[#565E59]">
                  과거 공모전도 비교할 수 있도록
                  정보는 유지합니다.
                </p>
              </div>
            )}

            {contests.length === 0 ? (
              <div className="mt-10 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center">
                <p className="font-semibold">
                  비교할 수 있는 공모전이 없습니다.
                </p>

                <Link
                  to="/contests"
                  className="mt-5 inline-block text-sm font-semibold text-[#1F4D3A] underline underline-offset-4"
                >
                  공모전 다시 선택하기 →
                </Link>
              </div>
            ) : (
              <>
                {/* 비교 개수 */}
                <div className="mt-8 flex items-center gap-3 border-b border-[#D8DDD9] pb-4">
                  <span className="rounded bg-[#E4EDE7] px-3 py-1.5 font-mono-brand text-xs font-semibold text-[#1F4D3A]">
                    {contests.length} / 3
                  </span>

                  <span className="text-sm font-medium text-[#565E59]">
                    선택한 공모전 비교
                  </span>
                </div>

                {/* 한눈에 보는 비교 분석 */}
                <section className="mt-10">
                  <div className="mb-5">
                    <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#1F4D3A]">
                      QUICK COMPARISON
                    </p>

                    <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
                      한눈에 보는 비교 분석
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-[#565E59]">
                      등록된 공모전 정보를 기준으로
                      비교한 결과입니다.
                    </p>
                  </div>

                  {contests.length < 2 ? (
                    <div className="rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm text-[#565E59]">
                      공모전을 2개 이상 선택하면
                      주요 비교 결과가 표시됩니다.
                    </div>
                  ) : highlights.length > 0 ? (
                    <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-[#D8DDD9] bg-white sm:grid-cols-3 sm:divide-x sm:divide-[#D8DDD9]">
                      {highlights.map(
                        (highlight, index) => (
                          <div
                            key={highlight.title}
                            className={`min-w-0 p-5 sm:p-6 ${
                              index > 0
                                ? 'border-t border-[#D8DDD9] sm:border-t-0'
                                : ''
                            }`}
                          >
                            <p className="text-[13px] font-semibold text-[#565E59]">
                              {highlight.title}
                            </p>

                            <p className="mt-4 break-words text-[22px] font-bold tracking-[-0.02em] text-[#1F4D3A] sm:text-[24px]">
                              {highlight.value}
                            </p>

                            <p className="word-keep mt-3 text-[13px] font-medium leading-6 text-[#1B1F1D]">
                              {highlight.contestNames}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm text-[#565E59]">
                      비교할 수 있는 정보가 부족합니다.
                    </div>
                  )}

                  <p className="word-keep mt-4 text-xs leading-6 text-[#565E59]">
                    정보가 없는 항목은 분석에서 제외합니다.
                    제출물 유형 수가 실제 준비 난이도를
                    의미하지는 않습니다.
                  </p>
                </section>

                {/* 상세 비교 */}
                <section className="mt-12">
                  <div className="mb-6">
                    <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#1F4D3A]">
                      DETAILED COMPARISON
                    </p>

                    <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
                      공모전 상세 비교
                    </h2>

                    <p className="mt-2 text-sm text-[#565E59]">
                      같은 항목을 기준으로 공모전별
                      조건을 확인해 보세요.
                    </p>
                  </div>

                  {/* 모바일 전용 */}
                  <div className="md:hidden">

                    {/* 비교 대상 안내 */}
                    <div className="rounded-lg border border-[#D8DDD9] bg-white p-4">
                      <h3 className="text-sm font-bold">
                        비교 대상
                      </h3>

                      <div className="mt-3 divide-y divide-[#D8DDD9]">
                        {contests.map(
                          (contest, index) => {
                            const status =
                              getContestMetrics(contest)
                                .status

                            const officialUrl =
                              getOfficialUrl(
                                contest.official_url
                              )

                            return (
                              <div
                                key={contest.id}
                                className="flex min-w-0 items-start gap-3 py-3"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#E4EDE7] font-mono-brand text-xs font-semibold text-[#1F4D3A]">
                                  {COMPARE_LABELS[index]}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <p className="word-keep text-sm font-semibold leading-6">
                                    {contest.title}
                                  </p>

                                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                                    {status === '마감' && (
                                      <span className="rounded bg-[#E8EBE8] px-2 py-1 text-xs text-[#565E59]">
                                        마감
                                      </span>
                                    )}

                                    <Link
                                      to={`/contests/${contest.id}`}
                                      className="text-xs font-semibold text-[#1F4D3A]"
                                    >
                                      상세 정보 →
                                    </Link>

                                    {officialUrl && (
                                      <a
                                        href={officialUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-semibold text-[#1F4D3A]"
                                      >
                                        공식 공고 ↗
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          }
                        )}
                      </div>
                    </div>

                    {/* 모바일 분류 탭 */}
                    <div
                      className="mt-5 grid grid-cols-2 gap-2"
                      aria-label="비교 항목 선택"
                    >
                      {COMPARE_GROUPS.map((group) => (
                        <button
                          key={group.id}
                          type="button"
                          aria-pressed={
                            activeGroup === group.id
                          }
                          onClick={() =>
                            setActiveGroup(group.id)
                          }
                          className={`rounded-md border px-3 py-3 text-sm font-semibold transition-colors ${
                            activeGroup === group.id
                              ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                              : 'border-[#BCC4BF] bg-white text-[#565E59]'
                          }`}
                        >
                          {group.label}
                        </button>
                      ))}
                    </div>

                    {/* 모바일 상세 항목 */}
                    <div className="mt-7">
                      <h3 className="text-lg font-bold">
                        {activeGroupLabel}
                      </h3>

                      <p className="mt-2 text-xs text-[#565E59]">
                        공모전별 정보를 비교합니다.
                      </p>

                      <div className="mt-4 space-y-3">
                        {mobileFields.map((field) => (
                          <div
                            key={field.label}
                            className="rounded-lg border border-[#D8DDD9] bg-white p-4"
                          >
                            <h4 className="border-b border-[#D8DDD9] pb-3 text-sm font-bold">
                              {field.label}
                            </h4>

                            <div className="divide-y divide-[#D8DDD9]">
                              {contests.map(
                                (contest, index) => (
                                  <div
                                    key={contest.id}
                                    className="flex min-w-0 items-start gap-3 py-3"
                                  >
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#E4EDE7] font-mono-brand text-xs font-semibold text-[#1F4D3A]">
                                      {COMPARE_LABELS[index]}
                                    </span>

                                    <div className="min-w-0 flex-1">
                                      <p className="word-keep text-xs leading-5 text-[#565E59]">
                                        {contest.title}
                                      </p>

                                      <p className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-[#1B1F1D]">
                                        {field.get(contest)}
                                      </p>
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 데스크톱 비교표 */}
                  <div className="hidden overflow-x-auto rounded-lg border border-[#D8DDD9] bg-white md:block">
                    <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="bg-[#E4EDE7]">
                          <th
                            scope="col"
                            className="w-[165px] min-w-[165px] border-b border-[#D8DDD9] p-5 text-sm font-bold text-[#1F4D3A]"
                          >
                            비교 항목
                          </th>

                          {contests.map((contest) => {
                            const status =
                              getContestMetrics(
                                contest
                              ).status

                            return (
                              <th
                                key={contest.id}
                                scope="col"
                                className="min-w-[200px] border-b border-l border-[#D8DDD9] p-5 align-top"
                              >
                                {status === '마감' && (
                                  <span className="mb-3 inline-block rounded bg-[#D8DDD9] px-2 py-1 font-mono-brand text-xs font-semibold text-[#565E59]">
                                    마감
                                  </span>
                                )}

                                <p className="word-keep text-base font-bold leading-6">
                                  {contest.title}
                                </p>

                                <Link
                                  to={`/contests/${contest.id}`}
                                  className="mt-3 inline-block text-xs font-semibold text-[#1F4D3A] hover:underline"
                                >
                                  상세 정보 보기 →
                                </Link>
                              </th>
                            )
                          })}
                        </tr>
                      </thead>

                      <tbody>
                        {comparisonFields.map((field) => (
                          <tr key={field.label}>
                            <th
                              scope="row"
                              className="border-b border-[#D8DDD9] bg-[#F5F6F3] p-5 font-semibold text-[#565E59]"
                            >
                              {field.label}
                            </th>

                            {contests.map((contest) => (
                              <td
                                key={contest.id}
                                className="whitespace-pre-wrap break-words border-b border-l border-[#D8DDD9] p-5 align-top leading-6 text-[#1B1F1D]"
                              >
                                {field.get(contest)}
                              </td>
                            ))}
                          </tr>
                        ))}

                        {/* 공식 공고 */}
                        <tr>
                          <th
                            scope="row"
                            className="bg-[#F5F6F3] p-5 font-semibold text-[#565E59]"
                          >
                            공식 공고
                          </th>

                          {contests.map((contest) => {
                            const officialUrl =
                              getOfficialUrl(
                                contest.official_url
                              )

                            return (
                              <td
                                key={contest.id}
                                className="border-l border-[#D8DDD9] p-5"
                              >
                                {officialUrl ? (
                                  <a
                                    href={officialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-[#1F4D3A] hover:underline"
                                  >
                                    공고 확인 ↗
                                  </a>
                                ) : (
                                  <span className="text-[#565E59]">
                                    정보 없음
                                  </span>
                                )}
                              </td>
                            )
                          })}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      {/* 푸터 */}
      <footer className="border-t border-[#D8DDD9] bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-7 text-xs leading-6 text-[#565E59] sm:px-8">
          <p className="font-bold text-[#1F4D3A]">
            공모길잡이
          </p>

          <p className="mt-1">
            공모전 정보는 변경될 수 있으므로
            지원 전 공식 공고를 확인해 주세요.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default ComparePage

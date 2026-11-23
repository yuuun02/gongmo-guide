
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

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
  return value?.length ? value.join(', ') : '정보 없음'
}

function getOfficialUrl(url: string | null) {
  return url && /^https?:\/\//i.test(url)
    ? url
    : null
}

// 비교 항목 및 모바일 카테고리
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
      const count = getContestMetrics(c).submissionCount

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
  const [searchParams] = useSearchParams()
  const rawIds = searchParams.get('ids') ?? ''

  // URL에서 유효한 ID 최대 3개 추출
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

  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // NEW: 모바일 비교 카테고리
  const [activeGroup, setActiveGroup] =
    useState<CompareGroup>('basic')

  // Supabase 데이터 조회 및 실시간 갱신
  useEffect(() => {
    if (ids.length === 0) return

    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const { data, error: queryError } = await supabase
          .from('contests')
          .select('*')
          .in('id', ids)

        if (queryError) {
          throw new Error(queryError.message)
        }

        if (!active || requestId !== currentRequest) return

        const records = (data ?? []) as ContestRecord[]

        // 비교 대상으로 선택한 순서 유지
        const ordered = ids.flatMap((id) => {
          const contest = records.find(
            (item) => item.id === id
          )

          return contest ? [contest] : []
        })

        setContests(ordered)
        setError(null)
      } catch (err) {
        if (!active || requestId !== currentRequest) return

        setError(
          err instanceof Error
            ? err.message
            : '공모전 정보를 불러오지 못했습니다.'
        )
      } finally {
        if (active && requestId === currentRequest) {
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
        if (status === 'SUBSCRIBED' && active) {
          void loadContests()
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [ids])

  // 자동 비교 분석
  const highlights = getCompareHighlights(contests)

  // 삭제되었거나 조회할 수 없는 ID
  const missingIds = ids.filter(
    (id) => !contests.some((contest) => contest.id === id)
  )

  // 마감된 공모전
  const closedContests = contests.filter(
    (contest) => getContestMetrics(contest).status === '마감'
  )

  // NEW: 모바일에서 선택한 카테고리의 항목만 표시
  const mobileFields = comparisonFields.filter(
    (field) => field.group === activeGroup
  )

  const activeGroupLabel =
    COMPARE_GROUPS.find((group) => group.id === activeGroup)
      ?.label ?? '기본 정보'

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1180px] px-5 py-8 sm:py-10">

        <Link
          to="/contests"
          className="text-sm font-medium text-blue-600"
        >
          ← 공모전 목록으로 돌아가기
        </Link>

        {/* 페이지 소개 */}
        <div className="mt-8">
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            공모전 비교하기
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            선택한 공모전의 참가 조건과 주요 정보를
            비교해 보세요.
          </p>
        </div>

        {ids.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white p-8 text-center">
            <p className="font-semibold text-slate-800">
              비교할 공모전이 선택되지 않았습니다.
            </p>

            <Link
              to="/contests"
              className="mt-4 inline-block text-blue-600"
            >
              공모전 선택하러 가기 →
            </Link>
          </div>
        ) : loading ? (
          <p className="mt-10 text-center text-slate-500">
            비교 정보를 불러오는 중입니다...
          </p>
        ) : error ? (
          <div className="mt-8 rounded-xl bg-red-50 p-5 text-red-600">
            데이터 조회 오류: {error}
          </div>
        ) : (
          <>
            {/* 조회 불가 공모전 안내 */}
            {missingIds.length > 0 && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5"
              >
                <p className="font-bold text-amber-900">
                  일부 공모전을 조회할 수 없습니다.
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-800">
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
                className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-4 sm:p-5"
              >
                <p className="font-bold text-slate-800">
                  마감된 공모전이 포함되어 있습니다.
                </p>

                <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                  {closedContests
                    .map((contest) => contest.title)
                    .join(', ')}
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  접수 마감일이 지난 공모전입니다.
                  과거 공모전 정보도 비교할 수 있도록 유지합니다.
                </p>
              </div>
            )}

            {contests.length === 0 ? (
              <div className="mt-8 rounded-xl bg-white p-8 text-center">
                <p className="font-semibold text-slate-800">
                  비교할 수 있는 공모전이 없습니다.
                </p>

                <Link
                  to="/contests"
                  className="mt-4 inline-block text-blue-600"
                >
                  공모전 다시 선택하기 →
                </Link>
              </div>
            ) : (
              <>
                <p className="mt-6 text-sm font-semibold text-blue-600">
                  총 {contests.length}개 공모전 비교
                </p>

                {/* 기존 자동 비교 분석 */}
                <section className="mt-8">
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    한눈에 보는 비교 분석
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    등록된 공모전 정보를 기준으로 비교한 결과입니다.
                  </p>

                  {contests.length < 2 ? (
                    <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                      공모전을 2개 이상 선택하면
                      주요 비교 결과가 표시됩니다.
                    </div>
                  ) : highlights.length > 0 ? (
                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                      {highlights.map((highlight) => (
                        <div
                          key={highlight.title}
                          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                        >
                          <p className="text-sm font-medium text-slate-500">
                            {highlight.title}
                          </p>

                          <p className="mt-3 break-words text-xl font-extrabold text-blue-600 sm:text-2xl">
                            {highlight.value}
                          </p>

                          <p className="mt-3 break-words text-sm font-semibold text-slate-800">
                            {highlight.contestNames}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl bg-white p-6 text-sm text-slate-500">
                      비교할 수 있는 정보가 부족합니다.
                    </div>
                  )}

                  <p className="mt-4 text-xs leading-6 text-slate-500">
                    정보가 없는 항목은 분석에서 제외합니다.
                    제출물 유형 수가 실제 준비 난이도를
                    의미하지는 않습니다.
                  </p>
                </section>

                {/* 상세 비교 영역 */}
                <section className="mt-12">
                  <h2 className="mb-5 text-xl font-bold text-slate-900 sm:text-2xl">
                    공모전 상세 비교
                  </h2>

                  {/* ======================================
                      모바일 전용 비교 UI
                      768px 미만에서만 표시
                     ====================================== */}
                  <div className="md:hidden">

                    {/* 비교 대상 목록 */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <h3 className="text-sm font-bold text-slate-900">
                        비교 대상
                      </h3>

                      <div className="mt-3 space-y-3">
                        {contests.map((contest, index) => {
                          const status =
                            getContestMetrics(contest).status

                          const officialUrl =
                            getOfficialUrl(contest.official_url)

                          return (
                            <div
                              key={contest.id}
                              className="flex min-w-0 items-start gap-3 border-t border-slate-100 pt-3"
                            >
                              {/* A, B, C 구분 */}
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-xs font-bold text-blue-700">
                                {COMPARE_LABELS[index]}
                              </span>

                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-semibold leading-6 text-slate-900">
                                  {contest.title}
                                </p>

                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                                  {status === '마감' && (
                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-500">
                                      마감
                                    </span>
                                  )}

                                  <Link
                                    to={`/contests/${contest.id}`}
                                    className="text-xs font-medium text-blue-600"
                                  >
                                    상세 정보 →
                                  </Link>

                                  {officialUrl && (
                                    <a
                                      href={officialUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs font-medium text-blue-600"
                                    >
                                      공식 공고 ↗
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* 비교 카테고리 선택 */}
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
                          className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                            activeGroup === group.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {group.label}
                        </button>
                      ))}
                    </div>

                    {/* 선택한 카테고리의 비교 항목 */}
                    <div className="mt-6">
                      <h3 className="text-lg font-bold text-slate-900">
                        {activeGroupLabel}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        같은 항목을 공모전별로 비교합니다.
                      </p>

                      <div className="mt-4 space-y-3">
                        {mobileFields.map((field) => (
                          <div
                            key={field.label}
                            className="rounded-xl border border-slate-200 bg-white p-4"
                          >
                            <h4 className="font-bold text-slate-900">
                              {field.label}
                            </h4>

                            <div className="mt-3 divide-y divide-slate-100">
                              {contests.map((contest, index) => (
                                <div
                                  key={contest.id}
                                  className="flex min-w-0 items-start gap-3 py-3"
                                >
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-xs font-bold text-blue-700">
                                    {COMPARE_LABELS[index]}
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <p className="break-words text-xs leading-5 text-slate-500">
                                      {contest.title}
                                    </p>

                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-slate-800">
                                      {field.get(contest)}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ======================================
                      데스크톱 비교표
                      768px 이상에서만 표시
                     ====================================== */}
                  <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
                    <table className="w-full min-w-[650px] border-collapse text-left text-sm">

                      <thead>
                        <tr className="bg-blue-50">
                          <th
                            scope="col"
                            className="w-[165px] min-w-[165px] border-b border-slate-200 p-5"
                          >
                            비교 항목
                          </th>

                          {contests.map((contest) => {
                            const status =
                              getContestMetrics(contest).status

                            return (
                              <th
                                key={contest.id}
                                scope="col"
                                className="min-w-[200px] border-b border-l border-slate-200 p-5 align-top"
                              >
                                {status === '마감' && (
                                  <span className="mb-3 inline-block rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
                                    마감
                                  </span>
                                )}

                                <p className="break-words text-base font-bold text-slate-900">
                                  {contest.title}
                                </p>

                                <Link
                                  to={`/contests/${contest.id}`}
                                  className="mt-3 inline-block text-xs font-semibold text-blue-600"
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
                              className="border-b border-slate-100 bg-slate-50 p-5 font-semibold text-slate-600"
                            >
                              {field.label}
                            </th>

                            {contests.map((contest) => (
                              <td
                                key={contest.id}
                                className="whitespace-pre-wrap break-words border-b border-l border-slate-100 p-5 align-top text-slate-800"
                              >
                                {field.get(contest)}
                              </td>
                            ))}
                          </tr>
                        ))}

                        {/* 공식 공고 링크 */}
                        <tr>
                          <th
                            scope="row"
                            className="bg-slate-50 p-5 font-semibold text-slate-600"
                          >
                            공식 공고
                          </th>

                          {contests.map((contest) => {
                            const officialUrl =
                              getOfficialUrl(contest.official_url)

                            return (
                              <td
                                key={contest.id}
                                className="border-l border-slate-100 p-5"
                              >
                                {officialUrl ? (
                                  <a
                                    href={officialUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-blue-600"
                                  >
                                    공고 확인 ↗
                                  </a>
                                ) : (
                                  '정보 없음'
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
    </div>
  )
}

export default ComparePage

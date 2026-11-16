
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { supabase } from '../lib/supabase'
import type { ContestRecord } from '../lib/contests'
import {
  getContestMetrics,
  getCompareHighlights,
} from '../lib/contestAnalysis'

function display(value: string | null | undefined) {
  return value?.trim() || '정보 없음'
}

function displayArray(value: string[] | null) {
  return value?.length ? value.join(', ') : '정보 없음'
}

const comparisonFields = [
  {
    label: '주최 기관',
    get: (c: ContestRecord) => display(c.organizer),
  },
  {
    label: '공모 분야',
    get: (c: ContestRecord) => displayArray(c.tags),
  },
  {
    label: '참가 대상',
    get: (c: ContestRecord) => displayArray(c.target),
  },
  {
    label: '참가 형태',
    get: (c: ContestRecord) => display(c.participation_type),
  },
  {
    label: '세부 참가 자격',
    get: (c: ContestRecord) => display(c.eligibility_details),
  },
  {
    label: '참가 지역',
    get: (c: ContestRecord) => display(c.region),
  },
  {
    label: '접수 시작일',
    get: (c: ContestRecord) => display(c.start_date),
  },
  {
    label: '접수 마감일',
    get: (c: ContestRecord) => display(c.deadline),
  },
  {
    label: '접수 상태',
    get: (c: ContestRecord) => getContestMetrics(c).status,
  },
  {
    label: '마감까지 남은 기간',
    get: (c: ContestRecord) => getContestMetrics(c).daysText,
  },
  {
    label: '제출물 유형',
    get: (c: ContestRecord) => displayArray(c.submission_type),
  },
  {
    label: '제출물 유형 수',
    get: (c: ContestRecord) => {
      const count = getContestMetrics(c).submissionCount
      return count === null ? '정보 없음' : `${count}종`
    },
  },
  {
    label: '제출 조건',
    get: (c: ContestRecord) => display(c.submission_requirements),
  },
  {
    label: '시상 내역',
    get: (c: ContestRecord) => display(c.prize),
  },
  {
    label: '총상금',
    get: (c: ContestRecord) =>
      c.prize_amount === null
        ? '정보 없음'
        : `${c.prize_amount.toLocaleString('ko-KR')}원`,
  },
  {
    label: '참가 비용',
    get: (c: ContestRecord) => display(c.participation_fee),
  },
]

function ComparePage() {
  const [searchParams] = useSearchParams()
  const rawIds = searchParams.get('ids') ?? ''

  // URL에서 유효한 공모전 ID만 추출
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

  // Supabase 조회 및 실시간 업데이트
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

        if (!active || currentRequest !== requestId) return

        const records = (data ?? []) as ContestRecord[]

        // 선택한 순서 유지
        const ordered = ids.flatMap((id) => {
          const contest = records.find((item) => item.id === id)
          return contest ? [contest] : []
        })

        setContests(ordered)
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

  const highlights = getCompareHighlights(contests)

  // NEW: 삭제되었거나 조회할 수 없는 공모전 ID
  const missingIds = ids.filter(
    (id) => !contests.some((contest) => contest.id === id)
  )

  // NEW: 마감된 공모전 확인
  const closedContests = contests.filter(
    (contest) => getContestMetrics(contest).status === '마감'
  )

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1180px] px-5 py-10">

        <Link
          to="/contests"
          className="text-sm font-medium text-blue-600"
        >
          ← 공모전 목록으로 돌아가기
        </Link>

        <div className="mt-8">
          <h1 className="text-3xl font-extrabold text-slate-900">
            공모전 비교하기
          </h1>

          <p className="mt-3 text-sm text-slate-500">
            선택한 공모전의 참가 조건과 주요 정보를 비교해 보세요.
          </p>
        </div>

        {ids.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white p-10 text-center">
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
            {/* NEW: 삭제된 공모전 안내 */}
            {missingIds.length > 0 && (
              <div
                role="alert"
                className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5"
              >
                <p className="font-bold text-amber-900">
                  일부 공모전을 조회할 수 없습니다.
                </p>

                <p className="mt-2 text-sm text-amber-800">
                  공모전 ID {missingIds.join(', ')}번은
                  삭제되었거나 현재 조회할 수 없습니다.
                  조회 가능한 공모전만 비교합니다.
                </p>
              </div>
            )}

            {/* NEW: 마감된 공모전 안내 */}
            {closedContests.length > 0 && (
              <div
                role="status"
                className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-5"
              >
                <p className="font-bold text-slate-800">
                  마감된 공모전이 포함되어 있습니다.
                </p>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {closedContests.map((contest) => contest.title).join(', ')}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  해당 공모전은 접수 마감일이 지난 상태입니다.
                  과거 공모전 정보도 비교할 수 있도록 유지합니다.
                </p>
              </div>
            )}

            {contests.length === 0 ? (
              <div className="mt-8 rounded-xl bg-white p-10 text-center">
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

                {/* 자동 비교 분석 */}
                <section className="mt-8">
                  <h2 className="text-2xl font-bold text-slate-900">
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
                          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                          <p className="text-sm font-medium text-slate-500">
                            {highlight.title}
                          </p>

                          <p className="mt-4 text-2xl font-extrabold text-blue-600">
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
                    제출물 유형 수가 실제 준비 난이도를 의미하지는 않습니다.
                  </p>
                </section>

                {/* 상세 비교표 */}
                <section className="mt-12">
                  <h2 className="mb-5 text-2xl font-bold text-slate-900">
                    공모전 상세 비교
                  </h2>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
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
                            const status = getContestMetrics(contest).status

                            return (
                              <th
                                scope="col"
                                key={contest.id}
                                className="min-w-[200px] border-b border-l border-slate-200 p-5 align-top"
                              >
                                {/* NEW: 마감 상태 표시 */}
                                {status === '마감' && (
                                  <span className="mb-3 inline-block rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
                                    마감
                                  </span>
                                )}

                                <p className="text-base font-bold text-slate-900">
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

                        <tr>
                          <th
                            scope="row"
                            className="bg-slate-50 p-5 font-semibold text-slate-600"
                          >
                            공식 공고
                          </th>

                          {contests.map((contest) => {
                            const url = contest.official_url

                            return (
                              <td
                                key={contest.id}
                                className="border-l border-slate-100 p-5"
                              >
                                {url && /^https?:\/\//i.test(url) ? (
                                  <a
                                    href={url}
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

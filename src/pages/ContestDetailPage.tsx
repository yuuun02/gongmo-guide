
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { supabase } from '../lib/supabase'
import type { ContestRecord } from '../lib/contests'

function display(value: string | null | undefined) {
  return value?.trim() || '미정'
}

function displayArray(value: string[] | null) {
  return value?.length ? value.join(', ') : '미정'
}

function ContestDetailPage() {
  const { id } = useParams()
  const contestId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^[1-9]\d*$/.test(id) &&
    Number.isSafeInteger(contestId)

  const [contest, setContest] = useState<ContestRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [failedImageUrl, setFailedImageUrl] =
    useState<string | null>(null)

  // Supabase 조회 및 실시간 갱신
  useEffect(() => {
    if (!validId) return

    let active = true
    let requestId = 0

    async function loadContest() {
      const currentRequest = ++requestId

      try {
        const { data, error: queryError } = await supabase
          .from('contests')
          .select('*')
          .eq('id', contestId)
          .maybeSingle()

        if (queryError) {
          throw new Error(queryError.message)
        }

        if (!active || requestId !== currentRequest) return

        setContest((data ?? null) as ContestRecord | null)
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
    setContest(null)
    setError(null)

    void loadContest()

    const channel = supabase
      .channel(`contest-detail-${contestId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'contests',
        },
        () => {
          void loadContest()
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && active) {
          void loadContest()
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [contestId, validId])

  const imageUrl =
    contest?.image_url &&
    /^https?:\/\//i.test(contest.image_url)
      ? contest.image_url
      : null

  const showImage =
    imageUrl !== null &&
    failedImageUrl !== imageUrl

  const officialUrl =
    contest?.official_url &&
    /^https?:\/\//i.test(contest.official_url)
      ? contest.official_url
      : null

  // 상세 정보 데이터
  const fields = contest
    ? [
        {
          label: '공모전 ID',
          value: String(contest.id),
        },
        {
          label: '주최 기관',
          value: display(contest.organizer),
        },
        {
          label: '공모 분야',
          value: displayArray(contest.tags),
        },
        {
          label: '참가 대상',
          value: displayArray(contest.target),
        },
        {
          label: '참가 형태',
          value: display(contest.participation_type),
        },
        {
          label: '세부 참가 자격',
          value: display(contest.eligibility_details),
        },
        {
          label: '참가 지역',
          value: display(contest.region),
        },
        {
          label: '접수 시작일',
          value: display(contest.start_date),
        },
        {
          label: '접수 마감일',
          value: display(contest.deadline),
        },
        {
          label: '제출물 유형',
          value: displayArray(contest.submission_type),
        },
        {
          label: '제출 조건',
          value: display(contest.submission_requirements),
        },
        {
          label: '시상 내역',
          value: display(contest.prize),
        },
        {
          label: '총상금',
          value:
            contest.prize_amount === null
              ? '미정'
              : `${contest.prize_amount.toLocaleString('ko-KR')}원`,
        },
        {
          label: '참가 비용',
          value: display(contest.participation_fee),
        },
        {
          label: '공식 공고 URL',
          value: display(contest.official_url),
        },
        {
          label: '등록일',
          value: contest.created_at
            ? new Date(contest.created_at).toLocaleString('ko-KR')
            : '미정',
        },
      ]
    : []

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1100px] px-4 py-7 sm:px-5 sm:py-10">

        <Link
          to="/contests"
          className="text-sm font-medium text-blue-600"
        >
          ← 공모전 목록으로 돌아가기
        </Link>

        {!validId ? (
          <p className="mt-10 text-slate-600">
            잘못된 공모전 주소입니다.
          </p>
        ) : loading ? (
          <p className="mt-10 text-slate-500">
            공모전 정보를 불러오는 중입니다...
          </p>
        ) : error ? (
          <div className="mt-8 rounded-xl bg-red-50 p-6 text-red-600">
            데이터 조회 오류: {error}
          </div>
        ) : !contest ? (
          <p className="mt-10 text-slate-600">
            해당 공모전을 찾을 수 없습니다.
          </p>
        ) : (
          <>
            {/* 공모전 기본 정보 */}
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mt-8 sm:p-8">
              <div className="grid gap-5 md:grid-cols-[300px_1fr] md:gap-8">

                {/* 포스터 */}
                <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl bg-slate-100 sm:h-auto sm:min-h-72">
                  {showImage ? (
                    <img
                      src={imageUrl}
                      alt={`${contest.title} 포스터`}
                      onError={() => {
                        setFailedImageUrl(imageUrl)
                      }}
                      className="h-full max-h-[500px] w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <span className="text-3xl">▧</span>
                      <p className="text-sm">
                        포스터 미등록
                      </p>
                    </div>
                  )}
                </div>

                {/* 기본 정보 */}
                <div>
                  <p className="text-sm font-medium text-blue-600">
                    {display(contest.organizer)}
                  </p>

                  <h1 className="mt-2 text-2xl font-extrabold leading-tight text-slate-900 sm:mt-3 sm:text-3xl">
                    {contest.title}
                  </h1>

                  <div className="mt-4 flex flex-wrap gap-2 sm:mt-5">
                    {(contest.tags ?? []).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 sm:mt-6 sm:leading-7">
                    {display(contest.description)}
                  </p>

                  {officialUrl && (
                    <a
                      href={officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 inline-block rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 sm:mt-7"
                    >
                      공식 공고 확인하기 ↗
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 공모전 상세 정보 */}
            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mt-8 sm:p-8">
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                공모전 상세 정보
              </h2>

              {/* 모바일: 항목명 왼쪽, 내용 오른쪽 */}
              <dl className="mt-4 divide-y divide-slate-100 sm:mt-6">
                {fields.map((field) => (
                  <div
                    key={field.label}
                    className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-x-3 py-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-x-5 sm:py-4"
                  >
                    <dt className="text-xs font-semibold leading-6 text-slate-500 sm:text-sm">
                      {field.label}
                    </dt>

                    <dd
                      className={`min-w-0 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800 ${
                        field.label === '공식 공고 URL'
                          ? 'break-all'
                          : ''
                      }`}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default ContestDetailPage

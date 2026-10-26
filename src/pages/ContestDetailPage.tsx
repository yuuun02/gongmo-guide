
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import type { ContestRecord } from '../lib/contests'

function ContestDetailPage() {
  const { id } = useParams()

  const [contest, setContest] = useState<ContestRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadContest() {
      setLoading(true)
      setError(null)
      setContest(null)

      const contestId = Number(id)

      if (!Number.isSafeInteger(contestId) || contestId < 1) {
        setError('올바르지 않은 공모전 번호입니다.')
        setLoading(false)
        return
      }

      const { data, error: queryError } = await supabase
        .from('contests')
        .select('*')
        .eq('id', contestId)
        .maybeSingle()

      if (!active) return

      if (queryError) {
        setError(queryError.message)
      } else {
        setContest(data as ContestRecord | null)
      }

      setLoading(false)
    }

    void loadContest()

    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <main className="p-10 text-center">
        공모전 정보를 불러오는 중입니다...
      </main>
    )
  }

  if (error || !contest) {
    return (
      <main className="mx-auto max-w-4xl p-10">
        <h1 className="text-2xl font-bold">
          {error || '공모전을 찾을 수 없습니다.'}
        </h1>
        <Link to="/" className="mt-6 inline-block text-blue-600">
          ← 메인 페이지로 돌아가기
        </Link>
      </main>
    )
  }

  const fields = [
    ['주최 기관', contest.organizer],
    ['분야', contest.tags?.join(', ')],
    ['참가 대상', contest.target?.join(', ')],
    ['참가 형태', contest.participation_type],
    ['세부 참가 자격', contest.eligibility_details],
    ['참가 지역', contest.region],
    ['접수 시작일', contest.start_date],
    ['접수 마감일', contest.deadline],
    ['제출물 유형', contest.submission_type?.join(', ')],
    ['제출 조건', contest.submission_requirements],
    ['시상 내역', contest.prize],
    [
      '총상금',
      contest.prize_amount !== null
        ? `${contest.prize_amount.toLocaleString('ko-KR')}원`
        : null,
    ],
    ['참가 비용', contest.participation_fee],
  ]

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-4xl px-5 py-10">

        <Link
          to="/"
          className="text-sm font-medium text-blue-600"
        >
          ← 공모전 목록으로 돌아가기
        </Link>

        <section className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
          <p className="mb-3 text-sm text-slate-500">
            공모전 상세 정보
          </p>

          <h1 className="text-3xl font-extrabold text-slate-900">
            {contest.title}
          </h1>

          <p className="mt-6 whitespace-pre-wrap text-slate-600">
            {contest.description || '공모전 설명이 없습니다.'}
          </p>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
          <h2 className="mb-6 text-xl font-bold">
            기본 정보 및 참가 조건
          </h2>

          <div className="divide-y divide-slate-100">
            {fields.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[160px_1fr]"
              >
                <span className="font-medium text-slate-500">
                  {label}
                </span>

                <span className="whitespace-pre-wrap text-slate-900">
                  {value || '정보 없음'}
                </span>
              </div>
            ))}
          </div>

          {contest.official_url &&
            /^https?:\/\//i.test(contest.official_url) && (
              <a
                href={contest.official_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-block rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
              >
                공식 공고 확인하기
              </a>
            )}
        </section>
      </main>
    </div>
  )
}

export default ContestDetailPage

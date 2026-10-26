
import { Link } from 'react-router'
import type { ContestRecord } from '../lib/contests'

type ContestCardProps = {
  contest: ContestRecord
}

function getRemainingDays(deadline: string | null) {
  if (!deadline) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const endDate = new Date(`${deadline}T00:00:00`)

  return Math.ceil(
    (endDate.getTime() - today.getTime()) / 86400000
  )
}

function ContestCard({ contest }: ContestCardProps) {
  const remaining = getRemainingDays(contest.deadline)

  const deadlineText =
    remaining === null
      ? '마감일 미정'
      : remaining < 0
        ? '마감'
        : remaining === 0
          ? 'D-DAY'
          : `D-${remaining}`

  const validOfficialUrl =
    contest.official_url &&
    /^https?:\/\//i.test(contest.official_url)
      ? contest.official_url
      : null

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-lg">

      {/* 카드 클릭 시 상세 페이지 이동 */}
      <Link
        to={`/contests/${contest.id}`}
        className="flex flex-1 flex-col"
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            {contest.organizer || '주최 기관 미정'}
          </span>

          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600">
            {deadlineText}
          </span>
        </div>

        <h3 className="mb-3 text-lg font-bold text-slate-900 hover:text-blue-600">
          {contest.title}
        </h3>

        <p className="mb-4 text-sm text-slate-500">
          {contest.description || '공모전 설명이 없습니다.'}
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          {(contest.tags ?? []).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-600"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-auto space-y-2 border-t border-slate-100 pt-4 text-sm">
          <p>
            <span className="text-slate-500">참가 대상: </span>
            {contest.target?.join(', ') || '미정'}
          </p>

          <p>
            <span className="text-slate-500">참가 형태: </span>
            {contest.participation_type || '미정'}
          </p>

          <p>
            <span className="text-slate-500">접수 마감: </span>
            {contest.deadline || '미정'}
          </p>

          <p>
            <span className="text-slate-500">시상 내역: </span>
            {contest.prize || '미정'}
          </p>
        </div>

        <p className="mt-5 text-right text-sm font-semibold text-blue-600">
          상세 정보 보기 →
        </p>
      </Link>

      {/* 공식 사이트 이동은 별도 링크 */}
      {validOfficialUrl && (
        <a
          href={validOfficialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 rounded-lg bg-blue-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-blue-700"
        >
          공식 공고 확인하기
        </a>
      )}
    </article>
  )
}

export default ContestCard

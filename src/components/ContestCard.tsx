
import { Link } from 'react-router'
import type { ContestRecord } from '../lib/contests'

type ContestCardProps = {
  contest: ContestRecord
  selected?: boolean
  onToggleCompare?: (id: number) => void
  compareDisabled?: boolean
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

function ContestCard({
  contest,
  selected = false,
  onToggleCompare,
  compareDisabled = false,
}: ContestCardProps) {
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
    <article
      className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm transition hover:shadow-lg ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-100'
          : 'border-slate-200'
      }`}
    >
      {/* 공모전 상세 페이지 이동 */}
      <Link
        to={`/contests/${contest.id}`}
        className="flex flex-1 flex-col"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            {contest.organizer || '주최 기관 미정'}
          </span>

          <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600">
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

      {/* 공모전 비교 선택 */}
      {onToggleCompare && (
        <button
          type="button"
          onClick={() => onToggleCompare(contest.id)}
          disabled={compareDisabled && !selected}
          aria-pressed={selected}
          className={`mt-4 rounded-lg border px-4 py-3 text-sm font-bold transition ${
            selected
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100'
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {selected ? '✓ 비교 선택됨 (해제)' : '+ 비교에 추가'}
        </button>
      )}

      {/* 공식 사이트 이동 */}
      {validOfficialUrl && (
        <a
          href={validOfficialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 rounded-lg bg-slate-800 px-4 py-3 text-center text-sm font-bold text-white hover:bg-slate-900"
        >
          공식 공고 확인하기
        </a>
      )}
    </article>
  )
}

export default ContestCard

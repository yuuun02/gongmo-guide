
import { useState } from 'react'
import { Link } from 'react-router'

import FavoriteButton from './FavoriteButton'
import type { ContestRecord } from '../lib/contests'

type ContestCardProps = {
  contest: ContestRecord
  selected?: boolean
  onToggleCompare?: (id: number) => void
  compareDisabled?: boolean
  recommendationReason?: string
}

function getRemainingDays(deadline: string | null) {
  if (!deadline) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const endDate = new Date(
    `${deadline}T00:00:00`
  )

  return Math.ceil(
    (endDate.getTime() - today.getTime()) /
      86400000
  )
}

function getCoverColor(tags: string[] | null) {
  if (tags?.includes('건축·공간')) {
    return '#E4EDE7'
  }

  if (tags?.includes('데이터·분석')) {
    return '#FBEFC4'
  }

  return '#F1F5F2'
}

function ContestCard({
  contest,
  selected = false,
  onToggleCompare,
  compareDisabled = false,
  recommendationReason,
}: ContestCardProps) {
  const [failedImageUrl, setFailedImageUrl] =
    useState<string | null>(null)

  const remaining = getRemainingDays(
    contest.deadline
  )

  const deadlineText =
    remaining === null
      ? '마감일 미정'
      : remaining < 0
        ? '마감'
        : remaining === 0
          ? 'D-DAY'
          : `D-${remaining}`

  const badgeColor =
    remaining === null || remaining < 0
      ? 'bg-[#E8EBE8] text-[#565E59]'
      : remaining <= 3
        ? 'bg-[#F2B705] text-[#1B1F1D]'
        : 'bg-[#FDF3D0] text-[#1B1F1D]'

  // image_url 컬럼이 없더라도 동작
  const imageValue = (
    contest as ContestRecord & {
      image_url?: string | null
    }
  ).image_url

  const imageUrl =
    imageValue &&
    /^https?:\/\//i.test(imageValue)
      ? imageValue
      : null

  const showImage =
    imageUrl !== null &&
    failedImageUrl !== imageUrl

  const officialUrl =
    contest.official_url &&
    /^https?:\/\//i.test(
      contest.official_url
    )
      ? contest.official_url
      : null

  const coverColor = getCoverColor(
    contest.tags
  )

  const mainTag =
    contest.tags?.[0] || '공모전'

  return (
    <article
      className={`relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border bg-white transition-colors hover:border-[#1F4D3A] ${
        selected
          ? 'border-[#1F4D3A] ring-1 ring-[#1F4D3A]'
          : 'border-[#D8DDD9]'
      }`}
    >
      {/* 즐겨찾기 버튼 */}
      <div className="absolute right-3 top-3 z-10">
        <FavoriteButton
          contestId={contest.id}
          compact
        />
      </div>

      <Link
        to={`/contests/${contest.id}`}
        className="flex flex-1 flex-col"
      >
        {/* 포스터 영역 */}
        <div
          className="relative flex h-36 flex-col justify-between overflow-hidden p-4"
          style={{
            backgroundColor: coverColor,
          }}
        >
          {showImage ? (
            <img
              src={imageUrl}
              alt={`${contest.title} 포스터`}
              loading="lazy"
              onError={() =>
                setFailedImageUrl(imageUrl)
              }
              className="absolute inset-0 h-full w-full object-contain"
            />
          ) : (
            <>
              <span className="relative z-[1] max-w-[75%] truncate font-mono-brand text-[11px] font-semibold text-[#565E59]">
                {mainTag}
              </span>

              <svg
                className="absolute -bottom-10 -right-5 h-40 w-40"
                viewBox="0 0 160 160"
                fill="none"
                aria-hidden="true"
              >
                {[10, 25, 40, 55, 70].map(
                  (offset) => (
                    <path
                      key={offset}
                      d={`M${offset} 160 C${offset - 35} 115 ${offset + 75} 95 ${offset + 30} 0`}
                      stroke="#1F4D3A"
                      strokeOpacity="0.17"
                      strokeWidth="1.5"
                    />
                  )
                )}
              </svg>

              <p className="relative z-[1] line-clamp-2 max-w-[85%] text-lg font-bold leading-snug text-[#1B1F1D] word-keep">
                {contest.title}
              </p>
            </>
          )}
        </div>

        {/* 공모전 정보 */}
        <div className="flex flex-1 flex-col p-[18px]">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span
              className={`rounded px-2 py-1 font-mono-brand text-xs font-semibold ${badgeColor}`}
            >
              {deadlineText}
            </span>

            <span className="text-xs text-[#565E59]">
              {contest.deadline
                ? `${contest.deadline} 마감`
                : '마감일 미정'}
            </span>
          </div>

          <h3 className="line-clamp-2 text-[17px] font-bold leading-snug text-[#1B1F1D] word-keep">
            {contest.title}
          </h3>

          <p className="mt-2 text-[13px] text-[#565E59]">
            {contest.organizer ||
              '주최 기관 미정'}
          </p>

          <p className="mt-4 text-sm font-semibold text-[#1F4D3A]">
            {contest.prize ||
              '시상 내역 미정'}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(contest.target ?? [])
              .slice(0, 2)
              .map((item) => (
                <span
                  key={item}
                  className="rounded bg-[#F1F5F2] px-2 py-1 text-xs text-[#565E59]"
                >
                  {item}
                </span>
              ))}

            {contest.participation_type && (
              <span className="rounded bg-[#F1F5F2] px-2 py-1 text-xs text-[#565E59]">
                {contest.participation_type}
              </span>
            )}
          </div>

          <p className="mt-auto pt-4 text-right text-[13px] font-semibold text-[#1F4D3A]">
            상세 정보 보기 →
          </p>
        </div>
      </Link>

      {/* 맞춤 탐색 결과 설명 */}
      {recommendationReason && (
        <div className="border-t border-[#D8DDD9] bg-[#F1F5F2] px-[18px] py-3 text-xs leading-5 text-[#1F4D3A]">
          <span className="mr-2 font-bold">
            선택 조건 일치
          </span>
          {recommendationReason}
        </div>
      )}

      {/* 기존 비교 기능 */}
      {onToggleCompare && (
        <div className="border-t border-[#D8DDD9] p-3">
          <button
            type="button"
            onClick={() =>
              onToggleCompare(contest.id)
            }
            disabled={
              compareDisabled && !selected
            }
            aria-pressed={selected}
            className={`w-full rounded-md border px-4 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              selected
                ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                : 'border-[#BCC4BF] bg-white text-[#1F4D3A] hover:bg-[#F1F5F2]'
            }`}
          >
            {selected
              ? '비교 선택됨 (해제)'
              : '+ 비교에 추가'}
          </button>
        </div>
      )}

      {/* 공식 공고 링크 */}
      {officialUrl && (
        <a
          href={officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="border-t border-[#D8DDD9] px-4 py-3 text-center text-xs font-semibold text-[#1F4D3A] hover:bg-[#F1F5F2]"
        >
          공식 공고 확인하기 ↗
        </a>
      )}
    </article>
  )
}

export default ContestCard


import type { ContestRecord } from './contests'

const DAY_MS = 86400000

export type ContestMetrics = {
  status: string
  daysLeft: number | null
  daysText: string
  submissionCount: number | null
}

export type CompareHighlight = {
  title: string
  contestNames: string
  value: string
}

// 날짜를 일 단위 숫자로 변환
function dateToDay(date: string | null): number | null {
  if (!date) return null

  const [year, month, day] = date.split('-').map(Number)

  return Math.floor(
    Date.UTC(year, month - 1, day) / DAY_MS
  )
}

function getTodayDay() {
  const today = new Date()

  return Math.floor(
    Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    ) / DAY_MS
  )
}

// 공모전별 주요 지표 계산
export function getContestMetrics(
  contest: ContestRecord
): ContestMetrics {
  const today = getTodayDay()
  const start = dateToDay(contest.start_date)
  const end = dateToDay(contest.deadline)

  const daysLeft = end === null ? null : end - today

  let status = '일정 미정'

  if (end !== null && end < today) {
    status = '마감'
  } else if (start !== null && start > today) {
    status = '접수 전'
  } else if (
    start !== null &&
    start <= today &&
    end !== null &&
    end >= today
  ) {
    status = '접수 중'
  } else if (start === null && end !== null) {
    status = '접수 시작일 미정'
  } else if (start !== null && end === null) {
    status = '마감일 미정'
  }

  let daysText = '정보 없음'

  if (daysLeft !== null) {
    if (daysLeft < 0) {
      daysText = '마감'
    } else if (daysLeft === 0) {
      daysText = 'D-DAY'
    } else {
      daysText = `D-${daysLeft}`
    }
  }

  const submissionCount =
    contest.submission_type?.length
      ? contest.submission_type.length
      : null

  return {
    status,
    daysLeft,
    daysText,
    submissionCount,
  }
}

// 2개 이상의 공모전을 비교하여 주요 결과 도출
export function getCompareHighlights(
  contests: ContestRecord[]
): CompareHighlight[] {
  if (contests.length < 2) return []

  const highlights: CompareHighlight[] = []

  const records = contests.map((contest) => ({
    contest,
    metrics: getContestMetrics(contest),
  }))

  // 1. 마감일이 가장 가까운 공모전
  const upcoming = records.filter(
    (item) =>
      item.metrics.daysLeft !== null &&
      item.metrics.daysLeft >= 0
  )

  if (upcoming.length > 0) {
    const closestDays = Math.min(
      ...upcoming.map((item) => item.metrics.daysLeft!)
    )

    const winners = upcoming.filter(
      (item) => item.metrics.daysLeft === closestDays
    )

    highlights.push({
      title: '마감일이 가장 가까운 공모전',
      contestNames: winners
        .map((item) => item.contest.title)
        .join(', '),
      value: closestDays === 0 ? '오늘 마감' : `D-${closestDays}`,
    })
  }

  // 2. 총상금이 가장 높은 공모전
  const withPrize = contests.filter(
    (contest) => contest.prize_amount !== null
  )

  if (withPrize.length > 0) {
    const highestPrize = Math.max(
      ...withPrize.map((contest) => contest.prize_amount!)
    )

    const winners = withPrize.filter(
      (contest) => contest.prize_amount === highestPrize
    )

    highlights.push({
      title: '총상금이 가장 높은 공모전',
      contestNames: winners
        .map((contest) => contest.title)
        .join(', '),
      value: `${highestPrize.toLocaleString('ko-KR')}원`,
    })
  }

  // 3. 제출물 유형이 가장 적은 공모전
  const withSubmissions = records.filter(
    (item) => item.metrics.submissionCount !== null
  )

  if (withSubmissions.length > 0) {
    const minimum = Math.min(
      ...withSubmissions.map(
        (item) => item.metrics.submissionCount!
      )
    )

    const winners = withSubmissions.filter(
      (item) => item.metrics.submissionCount === minimum
    )

    highlights.push({
      title: '제출물 유형이 가장 적은 공모전',
      contestNames: winners
        .map((item) => item.contest.title)
        .join(', '),
      value: `${minimum}종`,
    })
  }

  return highlights
}

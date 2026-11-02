
import type { ContestRecord } from './contests'

export type ChartItem = {
  name: string
  count: number
}

export type AnalyticsResult = {
  total: number
  active: number
  upcoming: number
  averagePrize: number | null
  knownPrizeCount: number
  tags: ChartItem[]
  targets: ChartItem[]
  submissions: ChartItem[]
  prizeBands: ChartItem[]
  monthlyDeadlines: ChartItem[]
}

// 오늘 날짜를 YYYY-MM-DD 형식으로 반환
function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// 여러 값을 중복 없이 집계
function countCategories(
  contests: ContestRecord[],
  getValues: (contest: ContestRecord) => string[]
): ChartItem[] {
  const counts = new Map<string, number>()

  contests.forEach((contest) => {
    const values = new Set(
      getValues(contest)
        .map((value) => value.trim())
        .filter(Boolean)
    )

    values.forEach((value) => {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    })
  })

  return Array.from(counts, ([name, count]) => ({
    name,
    count,
  })).sort(
    (a, b) =>
      b.count - a.count ||
      a.name.localeCompare(b.name, 'ko')
  )
}

// 전체 통계 계산
export function analyzeContests(
  contests: ContestRecord[]
): AnalyticsResult {
  const today = new Date()
  const todayText = formatDate(today)

  const after14Days = new Date(today)
  after14Days.setDate(after14Days.getDate() + 14)
  const soonText = formatDate(after14Days)

  // 접수 중: 접수 시작일과 마감일 모두 확인 가능한 경우
  const active = contests.filter(
    (contest) =>
      contest.start_date !== null &&
      contest.deadline !== null &&
      contest.start_date <= todayText &&
      contest.deadline >= todayText
  ).length

  // 오늘부터 14일 이내 마감
  const upcoming = contests.filter(
    (contest) =>
      contest.deadline !== null &&
      contest.deadline >= todayText &&
      contest.deadline <= soonText
  ).length

  // 총상금 평균: 금액이 등록된 경우만
  const knownPrizes = contests
    .map((contest) => contest.prize_amount)
    .filter(
      (amount): amount is number =>
        amount !== null && Number.isFinite(amount)
    )

  const averagePrize =
    knownPrizes.length > 0
      ? knownPrizes.reduce(
          (sum, amount) => sum + amount,
          0
        ) / knownPrizes.length
      : null

  // 분야별 공모전 수
  const tags = countCategories(
    contests,
    (contest) => contest.tags ?? []
  )

  // 참가 대상별 공모전 수
  const targets = countCategories(
    contests,
    (contest) => contest.target ?? []
  )

  // 제출물 유형별 공모전 수
  const submissions = countCategories(
    contests,
    (contest) => contest.submission_type ?? []
  )

  // 총상금 구간별 분포
  const prizeRanges = [
    { name: '500만원 미만', count: 0 },
    { name: '500만~1,000만원 미만', count: 0 },
    { name: '1,000만원 이상', count: 0 },
    { name: '금액 미정', count: 0 },
  ]

  contests.forEach((contest) => {
    const amount = contest.prize_amount

    if (amount === null) {
      prizeRanges[3].count++
    } else if (amount < 5000000) {
      prizeRanges[0].count++
    } else if (amount < 10000000) {
      prizeRanges[1].count++
    } else {
      prizeRanges[2].count++
    }
  })

  const prizeBands = prizeRanges.filter(
    (range) => range.count > 0
  )

  // 월별 마감 공모전 수
  const monthlyCounts = new Map<string, number>()

  contests.forEach((contest) => {
    if (!contest.deadline) return

    const month = contest.deadline.slice(0, 7)

    monthlyCounts.set(
      month,
      (monthlyCounts.get(month) ?? 0) + 1
    )
  })

  const monthlyDeadlines = Array.from(
    monthlyCounts,
    ([month, count]) => ({
      name: month.replace('-', '.'),
      count,
    })
  ).sort((a, b) => a.name.localeCompare(b.name))

  return {
    total: contests.length,
    active,
    upcoming,
    averagePrize,
    knownPrizeCount: knownPrizes.length,
    tags,
    targets,
    submissions,
    prizeBands,
    monthlyDeadlines,
  }
}


import {
  useEffect,
  useMemo,
  useState,
} from 'react'
import { Link, useNavigate } from 'react-router'

import Header from '../components/Header'
import ContestCard from '../components/ContestCard'

import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

import {
  useFavorites,
  removeFavorite,
  clearFavorites,
} from '../lib/favorites'

type ContestStatus =
  | 'open'
  | 'closed'
  | 'upcoming'
  | 'unknown'

type SortMode =
  | 'recent'
  | 'deadline'
  | 'prize'

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// 접수 상태 판별
function getContestStatus(
  contest: ContestRecord,
  today: string
): ContestStatus {
  if (
    contest.deadline !== null &&
    contest.deadline < today
  ) {
    return 'closed'
  }

  if (
    contest.start_date !== null &&
    contest.start_date > today
  ) {
    return 'upcoming'
  }

  if (
    contest.start_date !== null &&
    contest.deadline !== null &&
    contest.start_date <= today &&
    contest.deadline >= today
  ) {
    return 'open'
  }

  return 'unknown'
}

const statusLabels: Record<ContestStatus, string> = {
  open: '접수 중',
  closed: '마감',
  upcoming: '접수 예정',
  unknown: '접수 상태 미확인',
}

// 상금순 정렬에 사용할 금액
// 금액이 등록되지 않은 공모전은 null 반환
function getPrizeAmount(
  contest: ContestRecord
): number | null {
  const amount = contest.prize_amount

  if (
    amount === null ||
    amount === undefined
  ) {
    return null
  }

  const numericAmount = Number(amount)

  if (!Number.isFinite(numericAmount)) {
    return null
  }

  return numericAmount
}

function FavoritesPage() {
  const navigate = useNavigate()
  const favoriteIds = useFavorites()

  const [contests, setContests] =
    useState<ContestRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  // 접수 중만 보기
  const [showOpenOnly, setShowOpenOnly] =
    useState(false)

  // NEW: 정렬 방식
  const [sortMode, setSortMode] =
    useState<SortMode>('recent')

  const today = getLocalDate(new Date())

  // Supabase 데이터 조회 및 실시간 갱신
  useEffect(() => {
    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const data = await getContests()

        if (
          !active ||
          currentRequest !== requestId
        ) {
          return
        }

        setContests(data)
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
            : '공모전 데이터를 불러오지 못했습니다.'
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

    void loadContests()

    const channel = supabase
      .channel('favorites-contests-realtime')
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
          active &&
          status === 'SUBSCRIBED'
        ) {
          void loadContests()
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  // 최근 저장한 순서의 공모전 목록
  const savedContests = useMemo(() => {
    const contestMap = new Map(
      contests.map((contest) => [
        contest.id,
        contest,
      ] as const)
    )

    return [...favoriteIds]
      .reverse()
      .flatMap((id) => {
        const contest = contestMap.get(id)

        return contest ? [contest] : []
      })
  }, [favoriteIds, contests])

  // DB에서 조회되지 않는 공모전
  const missingIds = useMemo(() => {
    const knownIds = new Set(
      contests.map((contest) => contest.id)
    )

    return favoriteIds.filter(
      (id) => !knownIds.has(id)
    )
  }, [favoriteIds, contests])

  // 접수 상태별 개수
  const statusCounts = useMemo(() => {
    const counts = {
      open: 0,
      closed: 0,
      upcoming: 0,
      unknown: 0,
    }

    savedContests.forEach((contest) => {
      const status = getContestStatus(
        contest,
        today
      )

      counts[status] += 1
    })

    return counts
  }, [savedContests, today])

  // NEW: 즐겨찾기 정렬
  const sortedContests = useMemo(() => {
    // 최근 저장순: 기존 저장 순서 유지
    if (sortMode === 'recent') {
      return savedContests
    }

    const sorted = [...savedContests]

    // 마감일순: 가까운 날짜부터
    // 마감일이 없는 공모전은 뒤로
    if (sortMode === 'deadline') {
      sorted.sort((a, b) => {
        if (!a.deadline && !b.deadline) {
          return 0
        }

        if (!a.deadline) {
          return 1
        }

        if (!b.deadline) {
          return -1
        }

        return a.deadline.localeCompare(
          b.deadline
        )
      })

      return sorted
    }

    // 상금순: 금액이 높은 공모전부터
    // 상금 금액이 없는 공모전은 뒤로
    if (sortMode === 'prize') {
      sorted.sort((a, b) => {
        const aPrize = getPrizeAmount(a)
        const bPrize = getPrizeAmount(b)

        if (
          aPrize === null &&
          bPrize === null
        ) {
          return 0
        }

        if (aPrize === null) {
          return 1
        }

        if (bPrize === null) {
          return -1
        }

        return bPrize - aPrize
      })

      return sorted
    }

    return sorted
  }, [savedContests, sortMode])

  // 접수 상태 필터와 정렬 함께 적용
  const visibleContests = useMemo(() => {
    if (!showOpenOnly) {
      return sortedContests
    }

    return sortedContests.filter(
      (contest) =>
        getContestStatus(
          contest,
          today
        ) === 'open'
    )
  }, [
    sortedContests,
    showOpenOnly,
    today,
  ])

  function handleClearAll() {
    const confirmed = window.confirm(
      '저장한 즐겨찾기를 모두 삭제하시겠습니까?'
    )

    if (confirmed) {
      const success = clearFavorites()

      if (!success) {
        window.alert(
          '즐겨찾기를 삭제하지 못했습니다.'
        )
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() =>
          navigate('/contests')
        }
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">

        {/* 뒤로 가기 */}
        <Link
          to="/"
          className="text-sm font-semibold text-[#1F4D3A] hover:underline"
        >
          ← 메인 페이지로 돌아가기
        </Link>

        {/* 페이지 제목 */}
        <header className="mt-8">
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#1F4D3A]">
            MY FAVORITES
          </p>

          <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[36px]">
            즐겨찾기
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#565E59]">
            관심 있는 공모전을 저장하고,
            접수 상태와 정렬 기준에 따라 확인해 보세요.
          </p>
        </header>

        {/* 저장 현황 */}
        <section className="mt-8 rounded-lg border border-[#D8DDD9] bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">
                저장한 공모전
              </h2>

              <p className="mt-2 text-sm text-[#565E59]">
                총 {favoriteIds.length}개 저장
              </p>
            </div>

            {favoriteIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-md border border-[#BCC4BF] bg-white px-4 py-2.5 text-sm font-semibold text-[#565E59] hover:border-[#1F4D3A]"
              >
                전체 삭제
              </button>
            )}
          </div>

          {/* 상태별 요약 */}
          {!loading && !error && (
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#D8DDD9] pt-5 sm:grid-cols-3">

              <div className="rounded-md bg-[#F1F5F2] p-3">
                <p className="text-xs text-[#565E59]">
                  접수 중
                </p>

                <p className="mt-2 text-xl font-bold text-[#1F4D3A]">
                  {statusCounts.open}개
                </p>
              </div>

              <div className="rounded-md bg-[#F1F5F2] p-3">
                <p className="text-xs text-[#565E59]">
                  마감
                </p>

                <p className="mt-2 text-xl font-bold text-[#565E59]">
                  {statusCounts.closed}개
                </p>
              </div>

              <div className="col-span-2 rounded-md bg-[#F1F5F2] p-3 sm:col-span-1">
                <p className="text-xs text-[#565E59]">
                  접수 예정·상태 미확인
                </p>

                <p className="mt-2 text-xl font-bold text-[#565E59]">
                  {statusCounts.upcoming +
                    statusCounts.unknown}개
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 필터 + 정렬 */}
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-4">

            {/* 접수 상태 필터 */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={!showOpenOnly}
                onClick={() =>
                  setShowOpenOnly(false)
                }
                className={`rounded-md border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  !showOpenOnly
                    ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                    : 'border-[#BCC4BF] bg-white text-[#565E59] hover:border-[#1F4D3A]'
                }`}
              >
                전체 보기
              </button>

              <button
                type="button"
                aria-pressed={showOpenOnly}
                onClick={() =>
                  setShowOpenOnly(true)
                }
                className={`rounded-md border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  showOpenOnly
                    ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                    : 'border-[#BCC4BF] bg-white text-[#565E59] hover:border-[#1F4D3A]'
                }`}
              >
                접수 중만 보기
              </button>
            </div>

            {/* NEW: 정렬 선택 */}
            <label className="flex items-center gap-3 text-sm font-medium text-[#565E59]">
              정렬

              <select
                value={sortMode}
                onChange={(event) =>
                  setSortMode(
                    event.target.value as SortMode
                  )
                }
                className="h-11 min-w-[155px] rounded-md border border-[#BCC4BF] bg-white px-3 text-sm font-semibold text-[#1B1F1D] outline-none focus:border-[#1F4D3A]"
              >
                <option value="recent">
                  최근 저장순
                </option>

                <option value="deadline">
                  마감 빠른 순
                </option>

                <option value="prize">
                  상금 높은 순
                </option>
              </select>
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs leading-6 text-[#565E59]">
              접수 중 여부는 접수 시작일과 마감일이
              모두 등록된 공모전을 기준으로 판단합니다.
            </p>

            {!loading && !error && (
              <p
                aria-live="polite"
                className="text-xs font-semibold text-[#1F4D3A]"
              >
                {visibleContests.length}개 표시
              </p>
            )}
          </div>

          {/* 정렬 기준 설명 */}
          <p className="mt-1 text-xs leading-6 text-[#565E59]">
            {sortMode === 'recent'
              ? '최근 저장한 공모전부터 표시합니다.'
              : sortMode === 'deadline'
                ? '마감일이 가까운 순서로 표시합니다. 마감일 미등록 항목은 뒤로 이동합니다.'
                : '등록된 상금 금액이 높은 순서로 표시합니다. 금액 미등록 항목은 뒤로 이동합니다.'}
          </p>
        </section>

        {/* 로딩 */}
        {loading && (
          <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center text-sm text-[#565E59]">
            저장한 공모전을 불러오는 중입니다...
          </div>
        )}

        {/* 오류 */}
        {!loading && error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm text-[#565E59]"
          >
            데이터 조회 오류: {error}
          </div>
        )}

        {/* 즐겨찾기가 비어 있을 때 */}
        {!loading &&
          !error &&
          favoriteIds.length === 0 && (
            <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white px-5 py-14 text-center">
              <p className="text-lg font-bold">
                아직 저장한 공모전이 없습니다.
              </p>

              <p className="mt-3 text-sm leading-6 text-[#565E59]">
                공모전 카드의 북마크 버튼을 눌러
                저장해 보세요.
              </p>

              <Link
                to="/contests"
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-[#1F4D3A] px-6 text-sm font-semibold text-white hover:bg-[#173B2C]"
              >
                공모전 찾아보기 →
              </Link>
            </div>
          )}

        {/* 접수 중인 공모전이 없을 때 */}
        {!loading &&
          !error &&
          showOpenOnly &&
          favoriteIds.length > 0 &&
          visibleContests.length === 0 && (
            <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white px-5 py-12 text-center">
              <p className="font-bold">
                접수 중인 즐겨찾기 공모전이 없습니다.
              </p>

              <p className="mt-3 text-sm leading-6 text-[#565E59]">
                저장한 공모전이 삭제된 것은 아닙니다.
                전체 보기에서 다시 확인할 수 있습니다.
              </p>

              <button
                type="button"
                onClick={() =>
                  setShowOpenOnly(false)
                }
                className="mt-5 rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white"
              >
                전체 즐겨찾기 보기
              </button>
            </div>
          )}

        {/* DB에서 조회할 수 없는 공모전 */}
        {!loading &&
          !error &&
          !showOpenOnly &&
          missingIds.length > 0 && (
            <div className="mt-6 rounded-lg border border-[#D8DDD9] bg-white p-5">
              <h2 className="text-sm font-bold">
                현재 조회할 수 없는 공모전
              </h2>

              <p className="mt-2 text-xs leading-6 text-[#565E59]">
                삭제되었거나 조회할 수 없는
                공모전은 저장을 해제할 수 있습니다.
              </p>

              <div className="mt-3 space-y-2">
                {missingIds.map((id) => (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm">
                      공모전 ID {id}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        const success = removeFavorite(id)

                        if (!success) {
                          window.alert(
                            '즐겨찾기를 해제하지 못했습니다.'
                          )
                        }
                      }}
                      className="text-xs font-semibold text-[#1F4D3A] underline underline-offset-4"
                    >
                      저장 해제
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* 공모전 카드 목록 */}
        {!loading &&
          !error &&
          visibleContests.length > 0 && (
            <>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleContests.map((contest) => {
                  const status = getContestStatus(
                    contest,
                    today
                  )

                  const isClosed =
                    status === 'closed'

                  return (
                    <div
                      key={contest.id}
                      className="min-w-0"
                    >
                      {/* 접수 상태 표시 */}
                      <div className="mb-2 flex items-center gap-2">
                        <span
                          className={`rounded px-2.5 py-1 text-xs font-semibold ${
                            status === 'open'
                              ? 'bg-[#E4EDE7] text-[#1F4D3A]'
                              : status === 'closed'
                                ? 'bg-[#E8EBE8] text-[#565E59]'
                                : 'bg-[#FDF3D0] text-[#675410]'
                          }`}
                        >
                          {statusLabels[status]}
                        </span>
                      </div>

                      {/* 마감된 공모전은 회색 처리 */}
                      <div
                        className={
                          isClosed
                            ? 'grayscale opacity-[0.85]'
                            : ''
                        }
                      >
                        <ContestCard
                          contest={contest}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <p className="mt-5 text-xs leading-6 text-[#565E59]">
                마감된 공모전은 회색으로 표시됩니다.
                상세 정보 열람과 즐겨찾기 해제는
                계속 가능합니다.
              </p>
            </>
          )}

        {/* 저장 방식 안내 */}
        <p className="mt-8 border-t border-[#D8DDD9] pt-5 text-xs leading-6 text-[#565E59]">
          즐겨찾기는 현재 브라우저에만 저장됩니다.
          다른 기기와 자동 동기화되지 않으며,
          사이트 데이터를 삭제하면 사라질 수 있습니다.
        </p>
      </main>
    </div>
  )
}

export default FavoritesPage

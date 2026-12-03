
import {
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  Link,
  useNavigate,
  useParams,
} from 'react-router'

import Header from '../components/Header'
import { supabase } from '../lib/supabase'
import type { ContestRecord } from '../lib/contests'

type DetailContest = ContestRecord & {
  min_age?: number | null
  max_age?: number | null
}

type ContestStatus =
  | 'open'
  | 'closed'
  | 'upcoming'
  | 'unknown'

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getContestStatus(
  contest: DetailContest,
  today: string
): ContestStatus {
  if (
    contest.deadline &&
    contest.deadline < today
  ) {
    return 'closed'
  }

  if (
    contest.start_date &&
    contest.start_date > today
  ) {
    return 'upcoming'
  }

  if (
    contest.start_date &&
    contest.deadline &&
    contest.start_date <= today &&
    contest.deadline >= today
  ) {
    return 'open'
  }

  return 'unknown'
}

function getStatusInfo(status: ContestStatus) {
  switch (status) {
    case 'open':
      return {
        label: '접수 중',
        className: 'bg-[#E4EDE7] text-[#1F4D3A]',
      }

    case 'closed':
      return {
        label: '접수 마감',
        className: 'bg-[#E8EBE8] text-[#565E59]',
      }

    case 'upcoming':
      return {
        label: '접수 예정',
        className: 'bg-[#FDF3D0] text-[#675410]',
      }

    default:
      return {
        label: '접수 상태 확인 필요',
        className: 'bg-[#F1F5F2] text-[#565E59]',
      }
  }
}

function getRemainingDays(deadline: string | null) {
  if (!deadline) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const end = new Date(`${deadline}T00:00:00`)

  return Math.ceil(
    (end.getTime() - today.getTime()) / 86400000
  )
}

function formatDate(date: string | null) {
  if (!date) return '미정'

  return date.replace(/-/g, '.')
}

function formatAgeRange(
  minAge?: number | null,
  maxAge?: number | null
) {
  if (minAge == null && maxAge == null) {
    return null
  }

  if (minAge != null && maxAge != null) {
    if (minAge === maxAge) {
      return `만 ${minAge}세`
    }

    return `만 ${minAge}세 ~ ${maxAge}세`
  }

  if (minAge != null) {
    return `만 ${minAge}세 이상`
  }

  return `만 ${maxAge}세 이하`
}

function getSafeUrl(url: string | null) {
  if (!url) return null

  const trimmed = url.trim()

  try {
    const parsed = new URL(trimmed)

    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:'
    ) {
      return parsed.href
    }
  } catch {
    return null
  }

  return null
}

function DetailRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="grid grid-cols-1 gap-2 border-b border-[#E8EBE8] py-4 last:border-b-0 sm:grid-cols-[145px_minmax(0,1fr)] sm:gap-6">
      <dt className="text-[13px] font-semibold text-[#565E59]">
        {label}
      </dt>

      <dd className="min-w-0 break-words text-[14px] leading-7 text-[#1B1F1D]">
        {children}
      </dd>
    </div>
  )
}

function DetailSection({
  number,
  title,
  children,
}: {
  number: string
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-[#D8DDD9] bg-white p-5 sm:p-7">
      <div className="flex items-center gap-3 border-b border-[#D8DDD9] pb-4">
        <span className="font-mono-brand text-sm font-semibold text-[#1F4D3A]">
          {number}
        </span>

        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#1B1F1D]">
          {title}
        </h2>
      </div>

      <dl className="mt-1">
        {children}
      </dl>
    </section>
  )
}

function TagList({
  values,
}: {
  values: string[] | null
}) {
  if (!values || values.length === 0) {
    return (
      <span className="text-[#89918B]">
        정보 미등록
      </span>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value, index) => (
        <span
          key={`${value}-${index}`}
          className="rounded-md border border-[#D8DDD9] bg-[#F5F6F3] px-3 py-1.5 text-xs font-medium text-[#1F4D3A]"
        >
          {value}
        </span>
      ))}
    </div>
  )
}

function ContestDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const contestId = Number(id)

  const validId =
    Number.isSafeInteger(contestId) &&
    contestId > 0

  const [contest, setContest] =
    useState<DetailContest | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [failedImage, setFailedImage] =
    useState<string | null>(null)

  // Supabase 공모전 상세 정보 조회
  useEffect(() => {
    if (!validId) {
      setContest(null)
      setLoading(false)
      setError(null)
      return
    }

    let active = true
    let requestId = 0

    setLoading(true)
    setContest(null)
    setError(null)

    async function loadContest() {
      const currentRequest = ++requestId

      try {
        const { data, error: queryError } =
          await supabase
            .from('contests')
            .select('*')
            .eq('id', contestId)
            .maybeSingle()

        if (queryError) {
          throw new Error(queryError.message)
        }

        if (
          !active ||
          currentRequest !== requestId
        ) {
          return
        }

        setContest(
          (data as DetailContest | null) ?? null
        )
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
            : '공모전 정보를 불러오지 못했습니다.'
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

    void loadContest()

    const channel = supabase
      .channel(`contest-detail-${contestId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'contests',
          filter: `id=eq.${contestId}`,
        },
        () => {
          void loadContest()
        }
      )
      .subscribe()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [contestId, validId])

  const today = getLocalDate(new Date())

  const status = contest
    ? getContestStatus(contest, today)
    : 'unknown'

  const statusInfo = getStatusInfo(status)

  const remaining = contest
    ? getRemainingDays(contest.deadline)
    : null

  const imageUrl = contest
    ? getSafeUrl(contest.image_url)
    : null

  const officialUrl = contest
    ? getSafeUrl(contest.official_url)
    : null

  const showImage =
    imageUrl !== null &&
    failedImage !== imageUrl

  const ageRange = contest
    ? formatAgeRange(
        contest.min_age,
        contest.max_age
      )
    : null

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() =>
          navigate('/contests')
        }
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
        {/* 상단 경로 */}
        <nav
          aria-label="현재 위치"
          className="flex flex-wrap items-center gap-2 text-[13px] text-[#565E59]"
        >
          <Link
            to="/"
            className="hover:text-[#1F4D3A]"
          >
            홈
          </Link>

          <span aria-hidden="true">/</span>

          <Link
            to="/contests"
            className="hover:text-[#1F4D3A]"
          >
            공모전 찾기
          </Link>

          <span aria-hidden="true">/</span>

          <span className="font-semibold text-[#1F4D3A]">
            상세 정보
          </span>
        </nav>

        {/* 로딩 */}
        {loading && (
          <div
            role="status"
            className="mt-8 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center text-sm text-[#565E59]"
          >
            공모전 정보를 불러오는 중입니다...
          </div>
        )}

        {/* 오류 */}
        {!loading && error && (
          <div
            role="alert"
            className="mt-8 rounded-lg border border-[#D8DDD9] bg-white p-8"
          >
            <h1 className="text-xl font-bold">
              공모전 정보를 불러오지 못했습니다.
            </h1>

            <p className="mt-3 break-words text-sm text-[#565E59]">
              {error}
            </p>

            <Link
              to="/contests"
              className="mt-6 inline-flex rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white"
            >
              공모전 목록으로 돌아가기
            </Link>
          </div>
        )}

        {/* 공모전 없음 */}
        {!loading && !error && !contest && (
          <div className="mt-8 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center">
            <h1 className="text-xl font-bold">
              해당 공모전을 찾을 수 없습니다.
            </h1>

            <p className="mt-3 text-sm text-[#565E59]">
              삭제되었거나 등록되지 않은 공모전일 수 있습니다.
            </p>

            <Link
              to="/contests"
              className="mt-6 inline-flex rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white"
            >
              전체 공모전 보기
            </Link>
          </div>
        )}

        {!loading && !error && contest && (
          <>
            {/* 제목 영역 */}
            <div className="mt-8 border-b border-[#D8DDD9] pb-7">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="font-mono-brand text-xs font-semibold tracking-[0.12em] text-[#1F4D3A]">
                  CONTEST DETAIL
                </span>

                <span className="text-[#BCC4BF]">
                  |
                </span>

                <span className="font-mono-brand text-xs text-[#565E59]">
                  NO. {contest.id}
                </span>
              </div>

              <h1 className="word-keep max-w-[950px] break-words text-[28px] font-bold leading-[1.4] tracking-[-0.03em] sm:text-[36px]">
                {contest.title}
              </h1>

              <p className="mt-4 text-sm text-[#565E59]">
                {contest.organizer || '주최 기관 미등록'}
              </p>
            </div>

            {/* 포스터 + 핵심 정보 */}
            <section className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
              {/* 포스터 */}
              <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-lg border border-[#D8DDD9] bg-white lg:mx-0">
                <div className="flex aspect-[4/5] items-center justify-center bg-[#E4EDE7]">
                  {showImage ? (
                    <img
                      src={imageUrl}
                      alt={`${contest.title} 포스터`}
                      className="h-full w-full object-contain"
                      onError={() => {
                        setFailedImage(imageUrl)
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-7 text-center">
                      <span className="font-mono-brand text-xs font-semibold tracking-[0.15em] text-[#1F4D3A]">
                        GONGMO GUIDE
                      </span>

                      <div className="h-px w-14 bg-[#1F4D3A]" />

                      <p className="word-keep text-xl font-bold leading-8 text-[#1F4D3A]">
                        {contest.title}
                      </p>

                      <p className="text-xs text-[#565E59]">
                        포스터 미등록
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* 핵심 정보 카드 */}
              <div className="min-w-0 rounded-lg border border-[#D8DDD9] bg-white p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-3 py-2 text-xs font-semibold ${statusInfo.className}`}
                  >
                    {statusInfo.label}
                  </span>

                  {remaining !== null &&
                    remaining >= 0 && (
                      <span className="rounded bg-[#FDF3D0] px-3 py-2 font-mono-brand text-xs font-semibold">
                        {remaining === 0
                          ? 'D-DAY'
                          : `D-${remaining}`}
                      </span>
                    )}
                </div>

                <h2 className="mt-6 text-xl font-bold">
                  공모전 기본 정보
                </h2>

                <dl className="mt-4">
                  <DetailRow label="주최·주관">
                    {contest.organizer || '정보 미등록'}
                  </DetailRow>

                  <DetailRow label="접수 시작일">
                    {formatDate(contest.start_date)}
                  </DetailRow>

                  <DetailRow label="접수 마감일">
                    {formatDate(contest.deadline)}
                  </DetailRow>

                  <DetailRow label="참가 방식">
                    {contest.participation_type ||
                      '정보 미등록'}
                  </DetailRow>

                  <DetailRow label="참가비">
                    {contest.participation_fee ||
                      '정보 미등록'}
                  </DetailRow>

                  <DetailRow label="분야">
                    <TagList values={contest.tags} />
                  </DetailRow>
                </dl>

                {officialUrl && (
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-md bg-[#1F4D3A] px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[#173B2C]"
                  >
                    공식 공고 확인하기
                    <span aria-hidden="true">↗</span>
                  </a>
                )}

                <p className="mt-3 text-xs leading-6 text-[#565E59]">
                  접수 자격과 일정은 변경될 수 있으니
                  지원 전 공식 공고를 확인해 주세요.
                </p>
              </div>
            </section>

            {/* 상세 정보 영역 */}
            <div className="mt-8 grid grid-cols-1 gap-6">
              {/* 01 참가 자격 */}
              <DetailSection
                number="01."
                title="참가 자격"
              >
                <DetailRow label="참가 대상">
                  <TagList values={contest.target} />
                </DetailRow>

                {ageRange && (
                  <DetailRow label="연령 조건">
                    {ageRange}
                  </DetailRow>
                )}

                <DetailRow label="지역 조건">
                  {contest.region || '정보 미등록'}
                </DetailRow>

                <DetailRow label="상세 참가 조건">
                  {contest.eligibility_details ? (
                    <p className="whitespace-pre-wrap break-words">
                      {contest.eligibility_details}
                    </p>
                  ) : (
                    <span className="text-[#89918B]">
                      별도 안내 없음
                    </span>
                  )}
                </DetailRow>
              </DetailSection>

              {/* 02 공모 내용 */}
              <DetailSection
                number="02."
                title="공모 내용"
              >
                <DetailRow label="공모 분야">
                  <TagList values={contest.tags} />
                </DetailRow>

                <DetailRow label="공모전 소개">
                  {contest.description ? (
                    <p className="whitespace-pre-wrap break-words">
                      {contest.description}
                    </p>
                  ) : (
                    <span className="text-[#89918B]">
                      소개 내용 미등록
                    </span>
                  )}
                </DetailRow>
              </DetailSection>

              {/* 03 접수 및 제출 */}
              <DetailSection
                number="03."
                title="접수 및 제출 안내"
              >
                <DetailRow label="접수 기간">
                  {formatDate(contest.start_date)}
                  {' ~ '}
                  {formatDate(contest.deadline)}
                </DetailRow>

                <DetailRow label="제출 형태">
                  <TagList
                    values={contest.submission_type}
                  />
                </DetailRow>

                <DetailRow label="제출 요건">
                  {contest.submission_requirements ? (
                    <p className="whitespace-pre-wrap break-words">
                      {contest.submission_requirements}
                    </p>
                  ) : (
                    <span className="text-[#89918B]">
                      제출 요건 미등록
                    </span>
                  )}
                </DetailRow>
              </DetailSection>

              {/* 04 시상 */}
              <DetailSection
                number="04."
                title="시상 및 혜택"
              >
                <DetailRow label="시상 내역">
                  {contest.prize ? (
                    <p className="whitespace-pre-wrap break-words">
                      {contest.prize}
                    </p>
                  ) : (
                    <span className="text-[#89918B]">
                      시상 내역 미등록
                    </span>
                  )}
                </DetailRow>

                {contest.prize_amount != null && (
                  <DetailRow label="등록된 상금">
                    {contest.prize_amount.toLocaleString(
                      'ko-KR'
                    )}
                    원
                  </DetailRow>
                )}
              </DetailSection>
            </div>

            {/* 하단 안내 */}
            <div className="mt-8 rounded-lg border border-[#D8DDD9] bg-[#F1F5F2] p-5 sm:p-6">
              <h2 className="text-sm font-bold text-[#1F4D3A]">
                지원 전 확인해 주세요.
              </h2>

              <p className="word-keep mt-2 text-[13px] leading-7 text-[#565E59]">
                공모길잡이는 등록된 공모전 정보를
                한곳에 모아 제공하는 서비스입니다.
                연령, 소속, 거주지, 제출 요건 등
                자세한 참가 자격은 공식 공고를
                기준으로 판단해 주세요.
              </p>

              {officialUrl && (
                <a
                  href={officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex text-sm font-semibold text-[#1F4D3A] underline underline-offset-4"
                >
                  주최 기관의 공식 공고 보기 ↗
                </a>
              )}
            </div>

            {/* 하단 이동 */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DDD9] pt-6">
              <Link
                to="/contests"
                className="inline-flex min-h-11 items-center rounded-md border border-[#BCC4BF] bg-white px-5 py-3 text-sm font-semibold text-[#1F4D3A] hover:bg-[#F1F5F2]"
              >
                ← 공모전 목록으로
              </Link>

              <Link
                to="/favorites"
                className="text-sm font-semibold text-[#1F4D3A] underline underline-offset-4"
              >
                내 즐겨찾기 보기 →
              </Link>
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-[#D8DDD9] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-7 text-xs text-[#565E59] sm:px-8">
          <p className="font-bold text-[#1F4D3A]">
            공모길잡이
          </p>

          <p>
            흩어진 공모전 정보를 쉽게 탐색하고 비교하는 서비스
          </p>
        </div>
      </footer>
    </div>
  )
}

export default ContestDetailPage

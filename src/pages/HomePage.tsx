
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import { Link, useNavigate } from 'react-router'

import Header from '../components/Header'
import ContestCard from '../components/ContestCard'
import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

type Participation = 'all' | 'solo' | 'team'
type SortMode = 'deadline' | 'newest'

type AgeContest = ContestRecord & {
  min_age?: number | null
  max_age?: number | null
}

type SearchConditions = {
  major: string
  interests: string[]
  targets: string[]
  age: number | null
  participation: Participation
}

type CategoryGroup = {
  label: string
  tags: string[]
}

const TARGET_OPTIONS = [
  '초등학생',
  '중학생',
  '고등학생',
  '대학생',
  '대학원생',
  '일반인',
  '누구나',
  '기업',
]

const majorOptions = [
  { value: '', label: '전공 무관' },
  { value: 'IT·AI', label: '컴퓨터·소프트웨어' },
  { value: '디자인', label: '디자인' },
  { value: '영상·콘텐츠', label: '영상·미디어' },
  { value: '건축·공간', label: '건축·공간' },
  { value: '데이터·분석', label: '데이터·통계' },
  { value: '마케팅·광고', label: '광고·마케팅' },
  { value: '과학·공학', label: '과학·공학' },
  { value: '문화·예술', label: '문화·예술' },
]

// 공모전 둘러보기 고정 분야 탭
const CATEGORY_GROUPS: CategoryGroup[] = [
  {
    label: '전체',
    tags: [],
  },
  {
    label: 'IT·AI',
    tags: [
      'IT·AI',
      '데이터·분석',
    ],
  },
  {
    label: '디자인',
    tags: [
      '디자인',
      '건축·공간',
    ],
  },
  {
    label: '영상·콘텐츠',
    tags: [
      '영상·콘텐츠',
      '문화 콘텐츠',
    ],
  },
  {
    label: '아이디어·기획',
    tags: [
      '아이디어·기획',
      '아이디어 제안',
      '네이밍',
    ],
  },
  {
    label: '문학·예술',
    tags: [
      '문화·예술',
      '문학·글쓰기',
      '미술',
      '소설',
      '시',
      '에세이',
      '음악',
    ],
  },
  {
    label: '마케팅·광고',
    tags: [
      '마케팅·광고',
    ],
  },
  {
    label: '과학·공학',
    tags: [
      '과학·공학',
    ],
  },
  {
    label: '사회·공공',
    tags: [
      '사회·공공',
      '교육',
    ],
  },
  {
    label: '환경·ESG',
    tags: [
      '환경·ESG',
      '친환경',
      '지속가능성',
      '기후',
    ],
  },
]

function getLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0')

  const day = String(
    date.getDate()
  ).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getRemainingDays(deadline: string | null) {
  if (!deadline) {
    return null
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const end = new Date(
    `${deadline}T00:00:00`
  )

  return Math.ceil(
    (end.getTime() - today.getTime()) /
      86400000
  )
}

function normalizeValue(value: string) {
  return value.replace(/\s/g, '').trim()
}

function isUnrestrictedTarget(value: string) {
  const normalized = normalizeValue(value)

  return (
    normalized === '누구나' ||
    normalized === '제한없음'
  )
}

function isCompanyTarget(value: string) {
  return normalizeValue(value) === '기업'
}

// NEW: 전공 제한이 없는 공모전 판별
function isMajorUnrestricted(
  contest: AgeContest
) {
  // 일반 개인 누구나 참가 가능하면
  // 특정 전공에 제한되지 않는 것으로 분류
  const openToEveryone = (
    contest.target ?? []
  ).some(isUnrestrictedTarget)

  if (openToEveryone) {
    return true
  }

  // 공고 상세 조건에 전공 무관이 명시된 경우
  const details = normalizeValue(
    contest.eligibility_details ?? ''
  ).toLowerCase()

  const unrestrictedExpressions = [
    '전공무관',
    '학과무관',
    '전공불문',
    '학과불문',
    '전공제한없음',
    '학과제한없음',
    '전공상관없음',
    '학과상관없음',
    '전공에상관없이',
    '학과에상관없이',
    '전공에관계없이',
    '학과에관계없이',
    '전공과관계없이',
    '비전공자도',
  ]

  return unrestrictedExpressions.some(
    (expression) =>
      details.includes(expression)
  )
}

// NEW: 전공 분야 필터
// 해당 분야 공모전 OR 전공 무관 공모전
function matchesMajor(
  contest: AgeContest,
  selectedMajor: string
) {
  // 전공 무관 선택 시 제한하지 않음
  if (!selectedMajor) {
    return true
  }

  // 선택한 전공 분야의 공모전
  const isRelatedMajor = (
    contest.tags ?? []
  ).some(
    (tag) =>
      normalizeValue(tag) ===
      normalizeValue(selectedMajor)
  )

  if (isRelatedMajor) {
    return true
  }

  // 전공 제한이 없는 공모전
  return isMajorUnrestricted(contest)
}

// 참가 대상 필터
// 복수 선택은 OR
function matchesTarget(
  targets: string[] | null,
  selectedTargets: string[]
) {
  if (selectedTargets.length === 0) {
    return true
  }

  if (!targets || targets.length === 0) {
    return false
  }

  const hasEveryone = targets.some(
    isUnrestrictedTarget
  )

  const hasCompany = targets.some(
    isCompanyTarget
  )

  return selectedTargets.some((selected) => {
    if (selected === '기업') {
      return hasCompany
    }

    if (selected === '누구나') {
      return hasEveryone
    }

    return (
      targets.some(
        (target) =>
          normalizeValue(target) ===
          normalizeValue(selected)
      ) ||
      hasEveryone
    )
  })
}

// 연령 필터
function matchesAge(
  contest: AgeContest,
  age: number | null
) {
  if (age === null) {
    return true
  }

  const minAge = contest.min_age
  const maxAge = contest.max_age

  if (
    minAge !== null &&
    minAge !== undefined &&
    age < minAge
  ) {
    return false
  }

  if (
    maxAge !== null &&
    maxAge !== undefined &&
    age > maxAge
  ) {
    return false
  }

  return true
}

// 나이만 입력했을 때
// 기업 전용 공모전 제외
function canMatchAgeOnly(
  targets: string[] | null
) {
  if (!targets || targets.length === 0) {
    return false
  }

  return targets.some(
    (target) => !isCompanyTarget(target)
  )
}

// 참가 대상 OR, 나이 AND
function matchesEligibility(
  contest: AgeContest,
  selectedTargets: string[],
  age: number | null
) {
  if (
    !matchesTarget(
      contest.target,
      selectedTargets
    )
  ) {
    return false
  }

  if (
    selectedTargets.length === 0 &&
    age !== null &&
    !canMatchAgeOnly(contest.target)
  ) {
    return false
  }

  return matchesAge(contest, age)
}

// 참가 방식 필터
function matchesParticipation(
  value: string | null,
  preference: Participation
) {
  if (preference === 'all') {
    return true
  }

  if (!value || !value.trim()) {
    return false
  }

  const normalized = normalizeValue(value)

  const both =
    normalized.includes('모두') ||
    normalized.includes('상관없음') ||
    normalized.includes('무관') ||
    normalized.includes('제한없음') ||
    normalized.includes('개인·팀') ||
    normalized.includes('개인/팀') ||
    normalized.includes('개인또는팀') ||
    normalized.includes('개인및팀') ||
    (
      normalized.includes('개인') &&
      normalized.includes('팀')
    )

  if (both) {
    return true
  }

  if (preference === 'solo') {
    return (
      normalized.includes('개인') ||
      normalized.includes('1인')
    )
  }

  return (
    normalized.includes('팀') ||
    normalized.includes('단체')
  )
}

// 공모전 둘러보기의 통합 분야 필터
function matchesCategory(
  tags: string[] | null,
  category: string
) {
  if (category === '전체') {
    return true
  }

  const selectedGroup = CATEGORY_GROUPS.find(
    (group) => group.label === category
  )

  if (!selectedGroup) {
    return false
  }

  const contestTags = tags ?? []

  return selectedGroup.tags.some(
    (tag) => contestTags.includes(tag)
  )
}

function SelectionButton({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-9 rounded-md border px-2.5 py-2 text-[12px] font-semibold transition-colors sm:text-[13px] ${
        selected
          ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
          : 'border-[#BCC4BF] bg-white text-[#1B1F1D] hover:border-[#1F4D3A]'
      }`}
    >
      {selected ? '✓ ' : ''}
      {label}
    </button>
  )
}

function HomePage() {
  const navigate = useNavigate()

  const [contests, setContests] =
    useState<AgeContest[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [realtimeStatus, setRealtimeStatus] =
    useState('연결 중')

  // 맞춤 탐색 입력
  const [major, setMajor] = useState('')
  const [interests, setInterests] =
    useState<string[]>([])

  const [selectedTargets, setSelectedTargets] =
    useState<string[]>([])

  const [ageInput, setAgeInput] = useState('')

  const [participation, setParticipation] =
    useState<Participation>('all')

  const [showAllInterests, setShowAllInterests] =
    useState(false)

  // 적용된 검색 조건
  const [appliedConditions, setAppliedConditions] =
    useState<SearchConditions | null>(null)

  const [category, setCategory] =
    useState('전체')

  const [sortMode, setSortMode] =
    useState<SortMode>('deadline')

  // Supabase 실시간 조회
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

    void loadContests()

    const channel = supabase
      .channel('contests-realtime')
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
        if (!active) return

        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('연결됨')
          void loadContests()
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setRealtimeStatus('연결 끊김')
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  const today = getLocalDate(new Date())

  const activeContests = contests.filter(
    (contest) =>
      !contest.deadline ||
      contest.deadline >= today
  )

  // 관심 분야는 DB의 기존 세부 태그 사용
  const interestOptions = Array.from(
    new Set(
      activeContests.flatMap(
        (contest) => contest.tags ?? []
      )
    )
  ).sort((a, b) => a.localeCompare(b, 'ko'))

  const visibleInterestOptions = showAllInterests
    ? interestOptions
    : Array.from(
        new Set([
          ...interests,
          ...interestOptions.slice(0, 10),
        ])
      )

  // 공모전 둘러보기 고정 10개 탭
  const categories = CATEGORY_GROUPS.map(
    (group) => group.label
  )

  function toggleInterest(tag: string) {
    setInterests((previous) =>
      previous.includes(tag)
        ? previous.filter(
            (item) => item !== tag
          )
        : [...previous, tag]
    )
  }

  function toggleTarget(target: string) {
    setSelectedTargets((previous) =>
      previous.includes(target)
        ? previous.filter(
            (item) => item !== target
          )
        : [...previous, target]
    )
  }

  const age =
    ageInput.trim() === ''
      ? null
      : Number(ageInput)

  const ageValid =
    age === null ||
    (
      Number.isInteger(age) &&
      age >= 0 &&
      age <= 120
    )

  const hasSearchCondition =
    major !== '' ||
    interests.length > 0 ||
    selectedTargets.length > 0 ||
    age !== null ||
    participation !== 'all'

  // 맞춤 탐색 결과
  const recommendedContests = activeContests.filter(
    (contest) => {
      if (!appliedConditions) {
        return true
      }

      const tags = contest.tags ?? []

      // NEW: 관련 전공 OR 전공 무관
      const matchesMajorCondition =
        matchesMajor(
          contest,
          appliedConditions.major
        )

      // 관심 분야 복수 선택은 OR
      const matchesInterests =
        appliedConditions.interests.length === 0 ||
        appliedConditions.interests.some(
          (tag) => tags.includes(tag)
        )

      const matchesTargetAndAge =
        matchesEligibility(
          contest,
          appliedConditions.targets,
          appliedConditions.age
        )

      const matchesParticipationType =
        matchesParticipation(
          contest.participation_type,
          appliedConditions.participation
        )

      // 서로 다른 필터 항목은 AND
      return (
        matchesMajorCondition &&
        matchesInterests &&
        matchesTargetAndAge &&
        matchesParticipationType
      )
    }
  )

  // 추천 결과 + 분야 탭 + 정렬
  const filteredContests = recommendedContests
    .filter((contest) =>
      matchesCategory(
        contest.tags,
        category
      )
    )
    .sort((a, b) => {
      if (sortMode === 'newest') {
        return b.id - a.id
      }

      if (!a.deadline) {
        return b.deadline ? 1 : b.id - a.id
      }

      if (!b.deadline) {
        return -1
      }

      return (
        a.deadline.localeCompare(b.deadline) ||
        b.id - a.id
      )
    })

  const visibleContests =
    filteredContests.slice(0, 6)

  // 14일 이내 마감 공모전
  const soonDate = new Date()
  soonDate.setDate(
    soonDate.getDate() + 14
  )

  const soonDateString =
    getLocalDate(soonDate)

  const upcomingContests = activeContests
    .filter(
      (contest) =>
        contest.deadline !== null &&
        contest.deadline >= today &&
        contest.deadline <= soonDateString
    )
    .sort((a, b) =>
      (a.deadline ?? '').localeCompare(
        b.deadline ?? ''
      )
    )
    .slice(0, 4)

  function handleRecommend(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (
      !hasSearchCondition ||
      !ageValid
    ) {
      return
    }

    setAppliedConditions({
      major,
      interests: [...interests],
      targets: [...selectedTargets],
      age,
      participation,
    })

    setCategory('전체')

    document
      .getElementById('recommended-contests')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
  }

  function clearRecommendation() {
    setMajor('')
    setInterests([])
    setSelectedTargets([])
    setAgeInput('')
    setParticipation('all')
    setAppliedConditions(null)
    setCategory('전체')
  }

  const recommendationSummary = appliedConditions
    ? [
        appliedConditions.major
          ? majorOptions.find(
              (item) =>
                item.value === appliedConditions.major
            )?.label
          : null,

        appliedConditions.interests.length > 0
          ? `관심 분야: ${appliedConditions.interests.join(', ')}`
          : null,

        appliedConditions.targets.length > 0
          ? `참가 대상: ${appliedConditions.targets.join(', ')}`
          : null,

        appliedConditions.age !== null
          ? `만 ${appliedConditions.age}세`
          : null,

        appliedConditions.participation === 'solo'
          ? '개인 참가'
          : appliedConditions.participation === 'team'
            ? '팀 참가'
            : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  // 추천 이유 설명
  function getRecommendationReason(
    contest: AgeContest
  ) {
    if (!appliedConditions) {
      return undefined
    }

    const matchedInterests =
      appliedConditions.interests.filter(
        (tag) =>
          (contest.tags ?? []).includes(tag)
      )

    const isRelatedMajor =
      appliedConditions.major !== '' &&
      (contest.tags ?? []).includes(
        appliedConditions.major
      )

    const isOpenMajor =
      appliedConditions.major !== '' &&
      !isRelatedMajor &&
      isMajorUnrestricted(contest)

    const reasons = [
      isRelatedMajor
        ? '전공 관련 분야'
        : null,

      isOpenMajor
        ? '전공 무관 참가 가능'
        : null,

      matchedInterests.length > 0
        ? `${matchedInterests.join(', ')} 관심 분야`
        : null,

      appliedConditions.targets.length > 0
        ? '참가 대상 조건 일치'
        : null,

      appliedConditions.age !== null
        ? '입력한 연령 범위 조건 일치'
        : null,

      appliedConditions.participation !== 'all'
        ? '참가 방식 조건 일치'
        : null,
    ].filter(Boolean)

    return reasons.join(' · ')
  }

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() =>
          navigate('/contests')
        }
      />

      <main>
        {/* HERO + 맞춤 탐색 */}
        <section className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-12 lg:py-14">
          {/* 왼쪽 소개 */}
          <div>
            <p className="mb-5 text-xs font-semibold tracking-[0.18em] text-[#1F4D3A]">
              YOUR CONTEST GUIDE
            </p>

            <h1 className="word-keep text-[28px] font-bold leading-[1.4] tracking-[-0.03em] sm:text-4xl lg:text-[38px]">
              전공이랑 관심 분야만
              <br />
              알려주세요.
              <br />

              <span className="relative inline-block">
                <span className="relative z-10">
                  지금 낼 수 있는
                </span>

                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-0 right-0 h-[10px] bg-[#F7D774] sm:h-[13px]"
                />
              </span>

              {' '}공모전을
              <br />
              함께 찾아드릴게요.
            </h1>

            <p className="word-keep mt-6 max-w-[500px] text-[15px] leading-8 text-[#565E59] sm:text-[17px]">
              흩어진 공모전 정보를 한곳에서 살펴보고,
              관심 분야와 참가 조건에 맞는 공모전을
              골라보세요.
            </p>

            <Link
              to="/contests"
              className="mt-7 inline-block text-sm font-semibold text-[#1F4D3A] underline underline-offset-4"
            >
              조건 없이 전체 공모전 보기 →
            </Link>
          </div>

          {/* 맞춤 탐색 폼 */}
          <form
            onSubmit={handleRecommend}
            className="min-w-0 rounded-lg border border-[#D8DDD9] bg-white p-5 sm:p-7"
          >
            <h2 className="text-xl font-bold tracking-[-0.02em]">
              원하는 조건으로 찾아드려요
            </h2>

            <p className="word-keep mt-2 text-[13px] leading-6 text-[#565E59]">
              현재 등록된 공모전의 분야, 참가 대상,
              연령 및 참가 형태를 기준으로 찾습니다.
            </p>

            {/* 01. 전공 계열 */}
            <div className="mt-7">
              <label
                htmlFor="major"
                className="mb-3 block text-sm font-semibold"
              >
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  01.
                </span>
                전공 계열
              </label>

              <select
                id="major"
                value={major}
                onChange={(event) =>
                  setMajor(event.target.value)
                }
                className="h-11 w-full rounded-md border border-[#BCC4BF] bg-white px-3 text-sm text-[#1B1F1D]"
              >
                {majorOptions.map((option) => (
                  <option
                    key={option.label}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 02. 관심 분야 */}
            <fieldset className="mt-7">
              <legend className="text-sm font-semibold">
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  02.
                </span>

                관심 분야

                <span className="ml-2 text-xs font-normal text-[#565E59]">
                  복수 선택 가능
                </span>
              </legend>

              <div className="mt-3 flex flex-wrap gap-2">
                {visibleInterestOptions.map((tag) => (
                  <SelectionButton
                    key={tag}
                    label={tag}
                    selected={interests.includes(tag)}
                    onClick={() =>
                      toggleInterest(tag)
                    }
                  />
                ))}
              </div>

              {interestOptions.length > 10 && (
                <button
                  type="button"
                  onClick={() =>
                    setShowAllInterests(
                      (previous) => !previous
                    )
                  }
                  className="mt-3 text-xs font-semibold text-[#1F4D3A] underline underline-offset-4"
                >
                  {showAllInterests
                    ? '관심 분야 접기 ↑'
                    : `관심 분야 더 보기 (${interestOptions.length}개) ↓`}
                </button>
              )}

              {interestOptions.length === 0 && (
                <p className="mt-3 text-xs text-[#565E59]">
                  등록된 관심 분야가 없습니다.
                </p>
              )}
            </fieldset>

            {/* 03 + 04. 참가 자격 */}
            <div className="mt-7 grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:gap-4">
              {/* 03. 참가 대상 */}
              <fieldset className="min-w-0">
                <legend className="text-sm font-semibold">
                  <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                    03.
                  </span>
                  참가 대상
                </legend>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {TARGET_OPTIONS.map((target) => (
                    <SelectionButton
                      key={target}
                      label={target}
                      selected={
                        selectedTargets.includes(
                          target
                        )
                      }
                      onClick={() =>
                        toggleTarget(target)
                      }
                    />
                  ))}
                </div>

                <p className="mt-2 text-xs leading-5 text-[#565E59]">
                  복수 선택 가능
                </p>
              </fieldset>

              {/* 04. 만 나이 */}
              <div className="min-w-0">
                <label
                  htmlFor="age"
                  className="block text-sm font-semibold"
                >
                  <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                    04.
                  </span>
                  만 나이

                  <span className="ml-1 text-xs font-normal text-[#565E59]">
                    (선택)
                  </span>
                </label>

                <div className="mt-3 flex h-11 items-center gap-2 rounded-md border border-[#BCC4BF] bg-white px-3 focus-within:border-[#1F4D3A]">
                  <input
                    id="age"
                    type="number"
                    min="0"
                    max="120"
                    step="1"
                    inputMode="numeric"
                    placeholder="예: 22"
                    value={ageInput}
                    onChange={(event) =>
                      setAgeInput(
                        event.target.value
                      )
                    }
                    aria-invalid={!ageValid}
                    className="min-w-0 w-full flex-1 bg-transparent text-sm text-[#1B1F1D] outline-none"
                  />

                  <span className="shrink-0 text-sm text-[#565E59]">
                    세
                  </span>
                </div>

                {!ageValid ? (
                  <p className="mt-2 text-xs leading-5 text-red-600">
                    0~120 사이의 정수를 입력해 주세요.
                  </p>
                ) : (
                  <p className="word-keep mt-2 text-xs leading-5 text-[#565E59]">
                    등록된 연령 제한을 기준으로 검색합니다.
                  </p>
                )}
              </div>
            </div>

            {/* 05. 참가 방식 */}
            <fieldset className="mt-7">
              <legend className="text-sm font-semibold">
                <span className="mr-2 font-mono-brand text-[#1F4D3A]">
                  05.
                </span>
                참가 방식
              </legend>

              <div className="mt-3 grid grid-cols-3 overflow-hidden rounded-md border border-[#BCC4BF]">
                {[
                  {
                    value: 'solo',
                    label: '개인',
                  },
                  {
                    value: 'team',
                    label: '팀',
                  },
                  {
                    value: 'all',
                    label: '상관없음',
                  },
                ].map((option, index) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={
                      participation ===
                      option.value
                    }
                    onClick={() =>
                      setParticipation(
                        option.value as Participation
                      )
                    }
                    className={`h-11 text-sm font-semibold ${
                      index > 0
                        ? 'border-l border-[#BCC4BF]'
                        : ''
                    } ${
                      participation ===
                      option.value
                        ? 'bg-[#1F4D3A] text-white'
                        : 'bg-white text-[#565E59]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* 검색 실행 */}
            <button
              type="submit"
              disabled={
                !hasSearchCondition ||
                !ageValid
              }
              className="mt-8 h-[52px] w-full rounded-md bg-[#1F4D3A] text-base font-semibold text-white transition-colors hover:bg-[#173B2C] disabled:cursor-not-allowed disabled:bg-[#D8DDD9] disabled:text-[#565E59]"
            >
              선택한 조건으로 공모전 찾기 →
            </button>

            {!hasSearchCondition && (
              <p className="mt-3 text-center text-xs text-[#565E59]">
                조건을 1개 이상 선택해 주세요.
              </p>
            )}
          </form>
        </section>

        {/* 마감 임박 공모전 */}
        <section className="border-y border-[#D8DDD9] bg-white">
          <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-bold tracking-[-0.02em]">
                  곧 마감되는 공모전
                </h2>

                <p className="mt-1 text-xs text-[#565E59]">
                  앞으로 14일 이내 마감 예정
                </p>
              </div>

              <Link
                to="/contests?deadline=soon"
                className="text-sm font-semibold text-[#1F4D3A]"
              >
                마감 임박 전체 보기 →
              </Link>
            </div>

            {upcomingContests.length > 0 ? (
              <div className="mt-5 grid gap-2 lg:grid-cols-2">
                {upcomingContests.map((contest) => {
                  const remaining =
                    getRemainingDays(
                      contest.deadline
                    )

                  return (
                    <Link
                      key={contest.id}
                      to={`/contests/${contest.id}`}
                      className="flex min-w-0 items-center gap-3 rounded-lg border border-[#D8DDD9] bg-[#F5F6F3] px-4 py-3 transition-colors hover:border-[#1F4D3A]"
                    >
                      <span
                        className={`shrink-0 rounded px-2 py-2 font-mono-brand text-xs font-semibold ${
                          remaining !== null &&
                          remaining <= 3
                            ? 'bg-[#F2B705]'
                            : 'bg-[#FDF3D0]'
                        }`}
                      >
                        {remaining === 0
                          ? 'D-DAY'
                          : `D-${remaining}`}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {contest.title}
                        </p>

                        <p className="mt-1 truncate text-xs text-[#565E59]">
                          {contest.organizer ||
                            '주최 기관 미정'}
                          {' · '}
                          {contest.deadline} 마감
                        </p>
                      </div>

                      <span className="shrink-0 text-[#1F4D3A]">
                        →
                      </span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <p className="mt-5 rounded-lg border border-[#D8DDD9] bg-[#F5F6F3] px-4 py-5 text-sm text-[#565E59]">
                현재 등록된 공모전 중 14일 이내
                마감 예정인 공모전이 없습니다.
              </p>
            )}
          </div>
        </section>

        {/* 공모전 둘러보기 */}
        <section
          id="recommended-contests"
          className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-12 sm:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[24px] font-bold tracking-[-0.02em] sm:text-[28px]">
                {appliedConditions
                  ? '선택 조건에 맞는 공모전'
                  : '공모전 둘러보기'}
              </h2>

              <p className="word-keep mt-2 text-sm leading-6 text-[#565E59]">
                {appliedConditions
                  ? recommendationSummary
                  : `마감되지 않은 공모전 ${activeContests.length}개를 살펴보세요.`}
              </p>

              {appliedConditions && (
                <button
                  type="button"
                  onClick={clearRecommendation}
                  className="mt-2 text-xs font-semibold text-[#1F4D3A] underline underline-offset-4"
                >
                  조건 초기화
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-[#565E59]">
              정렬

              <select
                value={sortMode}
                onChange={(event) =>
                  setSortMode(
                    event.target.value as SortMode
                  )
                }
                className="h-10 rounded-md border border-[#BCC4BF] bg-white px-3 text-sm text-[#1B1F1D]"
              >
                <option value="deadline">
                  마감 빠른 순
                </option>

                <option value="newest">
                  최근 등록순
                </option>
              </select>
            </label>
          </div>

          {/* 통합된 10개 분야 탭 */}
          <div className="mt-7 flex gap-5 overflow-x-auto border-b border-[#D8DDD9]">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={
                  category === item
                }
                onClick={() =>
                  setCategory(item)
                }
                className={`shrink-0 border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  category === item
                    ? 'border-[#1F4D3A] text-[#1F4D3A]'
                    : 'border-transparent text-[#565E59] hover:text-[#1F4D3A]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <p className="mt-5 text-xs text-[#565E59]">
            {loading
              ? '공모전을 불러오는 중입니다.'
              : `${filteredContests.length}개의 공모전`}
            {' · '}
            실시간 연결: {realtimeStatus}
          </p>

          {error && (
            <div className="mt-5 rounded-lg border border-[#D8DDD9] bg-white p-5 text-sm">
              데이터 조회 오류: {error}
            </div>
          )}

          {!loading && !error && (
            visibleContests.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleContests.map(
                  (contest) => (
                    <ContestCard
                      key={contest.id}
                      contest={contest}
                      recommendationReason={
                        getRecommendationReason(
                          contest
                        )
                      }
                    />
                  )
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-[#D8DDD9] bg-white p-8 text-center">
                <p className="font-semibold">
                  현재 조건에 맞는 공모전이 없습니다.
                </p>

                <p className="mt-2 text-sm text-[#565E59]">
                  관심 분야, 참가 대상 또는
                  나이를 변경해 보세요.
                </p>

                <button
                  type="button"
                  onClick={clearRecommendation}
                  className="mt-5 rounded-md bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white"
                >
                  전체 공모전 보기
                </button>
              </div>
            )
          )}

          {filteredContests.length > 6 && (
            <div className="mt-8 text-center">
              <Link
                to="/contests"
                className="inline-block rounded-md border border-[#1F4D3A] bg-white px-6 py-3 text-sm font-semibold text-[#1F4D3A] hover:bg-[#F1F5F2]"
              >
                전체 공모전 목록 보기 →
              </Link>
            </div>
          )}

          <p className="word-keep mt-6 text-xs leading-6 text-[#565E59]">
            선택 조건과 등록된 데이터가 일치하는
            공모전을 표시합니다.
            전공 무관 여부는 참가 대상과
            상세 자격 정보를 기준으로 판단합니다.
            나이 조건이 비어 있거나 참가 부문별로
            다른 공모전은 추가 확인이 필요할 수 있습니다.
            정확한 참가 자격과 접수 일정은
            주최 기관의 공식 공고를 확인해 주세요.
          </p>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#D8DDD9] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-7 text-xs text-[#565E59] sm:px-8">
          <p className="font-bold text-[#1F4D3A]">
            공모길잡이
          </p>

          <p>
            여러 곳에 흩어진 공모전 정보를
            쉽게 탐색하고 비교하는 서비스
          </p>

          <p>
            공모전 정보는 변경될 수 있으므로
            지원 전 공식 공고를 확인해 주세요.
          </p>
        </div>
      </footer>
    </div>
  )
}

export default HomePage

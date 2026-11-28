
import { Link, useNavigate } from 'react-router'
import Header from '../components/Header'

type FeatureIconName =
  | 'search'
  | 'compare'
  | 'analytics'
  | 'calendar'

type Feature = {
  number: string
  title: string
  description: string
  icon: FeatureIconName
  path: string
}

const features: Feature[] = [
  {
    number: '01',
    title: '공모전 탐색',
    description:
      '분야, 참가 대상, 마감일 등 원하는 조건으로 공모전을 검색할 수 있습니다.',
    icon: 'search',
    path: '/contests',
  },
  {
    number: '02',
    title: '공모전 비교',
    description:
      '최대 3개의 공모전을 선택해 참가 조건과 상금 등을 한눈에 비교할 수 있습니다.',
    icon: 'compare',
    path: '/contests',
  },
  {
    number: '03',
    title: '데이터 분석',
    description:
      '공모전의 분야, 참가 대상, 제출물 유형, 상금 분포를 그래프로 확인할 수 있습니다.',
    icon: 'analytics',
    path: '/analytics',
  },
  {
    number: '04',
    title: '모집 일정 확인',
    description:
      '현재 접수 중이거나 마감이 임박한 공모전을 빠르게 확인할 수 있습니다.',
    icon: 'calendar',
    path: '/contests?deadline=soon',
  },
]

function FeatureIcon({ name }: { name: FeatureIconName }) {
  const commonProps = {
    width: 25,
    height: 25,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  if (name === 'search') {
    return (
      <svg {...commonProps}>
        <circle cx="10.8" cy="10.8" r="7.2" />
        <path d="m16.2 16.2 4.7 4.7" />
      </svg>
    )
  }

  if (name === 'compare') {
    return (
      <svg {...commonProps}>
        <path d="M12 3v18" />
        <path d="M4 6h16" />
        <path d="M6 6 2.5 13h7L6 6Z" />
        <path d="M18 6 14.5 13h7L18 6Z" />
        <path d="M8 21h8" />
      </svg>
    )
  }

  if (name === 'analytics') {
    return (
      <svg {...commonProps}>
        <path d="M3 3v18h18" />
        <rect x="6" y="12" width="3" height="6" rx="0.5" />
        <rect x="11" y="8" width="3" height="10" rx="0.5" />
        <rect x="16" y="5" width="3" height="13" rx="0.5" />
      </svg>
    )
  }

  return (
    <svg {...commonProps}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 10h18" />
      <path d="m9 16 2 2 4-4" />
    </svg>
  )
}

function AboutPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      <Header
        onFindContests={() => navigate('/contests')}
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">

        {/* 뒤로 가기 */}
        <Link
          to="/"
          className="text-sm font-semibold text-[#1F4D3A] hover:underline"
        >
          ← 메인 페이지로 돌아가기
        </Link>

        {/* 서비스 소개 */}
        <section className="mt-12 max-w-[850px] sm:mt-16">
          <p className="mb-5 text-xs font-semibold tracking-[0.16em] text-[#1F4D3A]">
            ABOUT GONGMO GILJABI
          </p>

          <h1 className="word-keep text-[28px] font-bold leading-[1.45] tracking-[-0.03em] sm:text-[40px]">
            흩어진 공모전 정보,
            <br />
            <span className="relative inline-block">
              <span className="relative z-10">
                한곳에서 찾아보세요.
              </span>

              <span
                aria-hidden="true"
                className="absolute bottom-1 left-0 right-0 h-[10px] bg-[#F7D774] sm:h-[13px]"
              />
            </span>
          </h1>

          <p className="word-keep mt-7 max-w-[680px] text-[15px] leading-8 text-[#565E59] sm:text-[17px]">
            공모길잡이는 여러 사이트에 흩어진 공모전 정보를
            모아 제공하는 웹 서비스입니다.
            관심 분야와 참가 조건에 맞는 공모전을 찾고,
            비교와 데이터 분석을 통해 필요한 정보를
            더 쉽게 확인할 수 있습니다.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/contests"
              className="inline-flex h-[52px] items-center justify-center gap-3 rounded-md bg-[#1F4D3A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#173B2C]"
            >
              공모전 찾아보기
              <span aria-hidden="true">→</span>
            </Link>

            <Link
              to="/analytics"
              className="text-sm font-semibold text-[#1F4D3A] underline underline-offset-4"
            >
              데이터 분석 보기 →
            </Link>
          </div>
        </section>

        {/* 구분선 */}
        <div className="my-14 border-t border-[#D8DDD9] sm:my-16" />

        {/* 주요 기능 */}
        <section>
          <div className="mb-7">
            <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#1F4D3A]">
              WHAT YOU CAN DO
            </p>

            <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
              공모길잡이의 주요 기능
            </h2>

            <p className="mt-3 text-sm leading-7 text-[#565E59]">
              공모전을 찾는 과정부터 조건 비교까지,
              필요한 기능을 한곳에 모았습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {features.map((feature) => (
              <Link
                key={feature.number}
                to={feature.path}
                className="group flex min-h-[195px] flex-col rounded-lg border border-[#D8DDD9] bg-white p-5 transition-colors duration-150 hover:border-[#1F4D3A] sm:p-6"
              >
                <div className="flex items-start justify-between">
                  <span className="text-[#1F4D3A]">
                    <FeatureIcon name={feature.icon} />
                  </span>

                  <span className="font-mono-brand text-xs font-semibold text-[#87A693]">
                    {feature.number}
                  </span>
                </div>

                <h3 className="mt-7 text-[18px] font-bold tracking-[-0.02em] text-[#1B1F1D]">
                  {feature.title}
                </h3>

                <p className="word-keep mt-2 text-[13px] leading-6 text-[#565E59]">
                  {feature.description}
                </p>

                <p className="mt-auto pt-4 text-right text-xs font-semibold text-[#1F4D3A]">
                  자세히 보기 →
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* 이용 방법 */}
        <section className="mt-16">
          <div className="mb-6">
            <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#1F4D3A]">
              HOW IT WORKS
            </p>

            <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
              이렇게 이용해 보세요
            </h2>
          </div>

          <div className="grid grid-cols-1 border-y border-[#D8DDD9] sm:grid-cols-3">
            {[
              {
                number: '01',
                title: '조건 선택',
                description:
                  '관심 분야와 참가 방식 등 원하는 조건을 선택합니다.',
              },
              {
                number: '02',
                title: '공모전 탐색',
                description:
                  '조건에 맞는 공모전을 살펴보고 정보를 확인합니다.',
              },
              {
                number: '03',
                title: '비교 및 확인',
                description:
                  '관심 있는 공모전을 비교하고 공식 공고를 확인합니다.',
              },
            ].map((step, index) => (
              <div
                key={step.number}
                className={`py-6 sm:px-6 ${
                  index > 0
                    ? 'border-t border-[#D8DDD9] sm:border-l sm:border-t-0'
                    : ''
                } ${
                  index === 0 ? 'sm:pl-0' : ''
                }`}
              >
                <p className="font-mono-brand text-sm font-semibold text-[#1F4D3A]">
                  {step.number}
                </p>

                <h3 className="mt-4 text-base font-bold">
                  {step.title}
                </h3>

                <p className="word-keep mt-2 text-[13px] leading-6 text-[#565E59]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 하단 안내 */}
        <section className="mt-16 rounded-lg border border-[#D8DDD9] bg-[#E4EDE7] px-5 py-8 sm:px-8 sm:py-10">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold tracking-[-0.02em] text-[#1F4D3A] sm:text-[22px]">
                나에게 맞는 공모전을 찾아보세요.
              </h2>

              <p className="word-keep mt-3 text-sm leading-6 text-[#565E59]">
                원하는 조건으로 공모전을 검색하고,
                관심 있는 공모전을 비교해 보세요.
              </p>
            </div>

            <Link
              to="/contests"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[#1F4D3A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#173B2C]"
            >
              공모전 찾기 →
            </Link>
          </div>
        </section>

        <p className="word-keep mt-6 text-xs leading-6 text-[#565E59]">
          공모전 정보는 변경될 수 있으므로
          지원 전 반드시 주최 기관의 공식 공고를 확인해 주세요.
        </p>
      </main>

      {/* 푸터 */}
      <footer className="border-t border-[#D8DDD9] bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-7 text-xs text-[#565E59] sm:px-8">
          <p className="font-bold text-[#1F4D3A]">
            공모길잡이
          </p>

          <p className="mt-2">
            흩어진 공모전 정보를 한곳에서
            탐색하고 비교하는 서비스
          </p>
        </div>
      </footer>
    </div>
  )
}

export default AboutPage

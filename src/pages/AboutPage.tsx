
import { Link } from 'react-router'

const features = [
  {
    icon: '🔍',
    title: '공모전 탐색',
    description: '분야, 참가 대상, 마감일 등 원하는 조건으로 공모전을 검색할 수 있습니다.',
  },
  {
    icon: '⚖️',
    title: '공모전 비교',
    description: '최대 3개의 공모전을 선택해 참가 조건과 상금 등을 비교할 수 있습니다.',
  },
  {
    icon: '📊',
    title: '데이터 분석',
    description: '공모전의 분야, 참가 대상, 상금 분포를 그래프로 확인할 수 있습니다.',
  },
  {
    icon: '📅',
    title: '모집 일정 확인',
    description: '접수 중이거나 마감이 임박한 공모전을 쉽게 확인할 수 있습니다.',
  },
]

function AboutPage() {
  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1000px] px-5 py-10 sm:py-16">
        <Link
          to="/"
          className="text-sm font-medium text-blue-600"
        >
          ← 메인 페이지로 돌아가기
        </Link>

        {/* 서비스 소개 */}
        <section className="mt-10 text-center sm:mt-16">
          <p className="text-sm font-bold text-blue-600">
            ABOUT CONTESTFIT
          </p>

          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-slate-900 sm:text-4xl">
            흩어진 공모전 정보,
            <br />
            한곳에서 찾아보세요.
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
            공모길잡이는 다양한 공모전 정보를 모아 제공하고,
            검색부터 조건 비교와 데이터 분석까지 지원하는
            웹 서비스입니다.
          </p>
        </section>

        {/* 주요 기능 */}
        <section className="mt-16">
          <h2 className="mb-6 text-xl font-bold text-slate-900">
            주요 기능
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <span className="text-2xl" aria-hidden="true">
                  {feature.icon}
                </span>

                <h3 className="mt-4 font-bold text-slate-900">
                  {feature.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 시작하기 */}
        <section className="mt-12 rounded-2xl bg-blue-50 px-5 py-10 text-center sm:px-10">
          <h2 className="text-xl font-bold text-slate-900">
            나에게 맞는 공모전을 찾아보세요.
          </h2>

          <p className="mt-3 text-sm text-slate-600">
            관심 있는 공모전을 탐색하고 비교해 보세요.
          </p>

          <Link
            to="/contests"
            className="mt-6 inline-block rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700"
          >
            공모전 찾아보기 →
          </Link>
        </section>

        <p className="mt-8 text-center text-xs leading-6 text-slate-400">
          공모전 정보는 변경될 수 있으므로
          지원 전 반드시 주최 기관의 공식 공고를 확인해 주세요.
        </p>
      </main>
    </div>
  )
}

export default AboutPage

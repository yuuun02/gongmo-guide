
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { Link, useNavigate } from 'react-router'

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

import Header from '../components/Header'
import { supabase } from '../lib/supabase'

import {
  getContests,
  type ContestRecord,
} from '../lib/contests'

import { analyzeContests } from '../lib/analytics'

type ChartItem = {
  name: string
  count: number
}

const COLORS = {
  primary: '#1F4D3A',
  primaryHover: '#173B2C',
  greenMedium: '#56876F',
  greenLight: '#87A693',
  greenSoft: '#B8CBBF',
  greenPale: '#D8DDD9',
  text: '#1B1F1D',
  muted: '#565E59',
  border: '#D8DDD9',
}

const PIE_COLORS = [
  '#1F4D3A',
  '#56876F',
  '#87A693',
  '#B8CBBF',
  '#D8DDD9',
]

function formatMoney(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '정보 없음'
  }

  return `${Math.round(value).toLocaleString('ko-KR')}원`
}

// 분석 카드 공통 레이아웃
function ChartPanel({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="min-w-0 rounded-lg border border-[#D8DDD9] bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1B1F1D] sm:text-[20px]">
        {title}
      </h2>

      <p className="word-keep mt-2 text-xs leading-6 text-[#565E59] sm:text-[13px]">
        {description}
      </p>

      <div className="mt-5 min-w-0">
        {children}
      </div>
    </section>
  )
}

// 모바일 막대 목록 + 데스크톱 그래프
function CategoryBarChart({
  items,
  color,
}: {
  items: ChartItem[]
  color: string
}) {
  const data = items.slice(0, 10)

  const maxCount = Math.max(
    1,
    ...data.map((item) => item.count)
  )

  const desktopHeight = Math.max(
    190,
    data.length * 36 + 35
  )

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[#565E59]">
        분석할 데이터가 없습니다.
      </p>
    )
  }

  return (
    <>
      {/* 모바일: 간결한 막대 목록 */}
      <div className="space-y-4 sm:hidden">
        {data.map((item) => (
          <div
            key={item.name}
            className="min-w-0"
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <span className="word-keep min-w-0 text-[13px] font-medium leading-5 text-[#1B1F1D]">
                {item.name}
              </span>

              <span className="shrink-0 font-mono-brand text-xs font-semibold text-[#565E59]">
                {item.count}개
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-sm bg-[#E8EDE9]">
              <div
                className="h-full rounded-sm"
                style={{
                  width: `${
                    (item.count / maxCount) * 100
                  }%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 태블릿·데스크톱: 기존 Recharts */}
      <div
        className="hidden w-full min-w-0 sm:block"
        style={{ height: desktopHeight }}
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{
              top: 5,
              right: 12,
              bottom: 3,
              left: 0,
            }}
            barCategoryGap="25%"
          >
            <CartesianGrid
              stroke="#E1E6E2"
              strokeDasharray="3 3"
              horizontal={false}
            />

            <XAxis
              type="number"
              allowDecimals={false}
              tick={{
                fontSize: 11,
                fill: COLORS.muted,
              }}
              tickLine={false}
              axisLine={{
                stroke: COLORS.border,
              }}
            />

            <YAxis
              type="category"
              dataKey="name"
              width={105}
              interval={0}
              tick={{
                fontSize: 11,
                fill: COLORS.muted,
              }}
              tickLine={false}
              axisLine={false}
            />

            <Tooltip
              formatter={(value) => `${value}개`}
              contentStyle={{
                border: `1px solid ${COLORS.border}`,
                borderRadius: 6,
                boxShadow: 'none',
                fontSize: 12,
              }}
            />

            <Bar
              dataKey="count"
              fill={color}
              radius={[0, 3, 3, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

function AnalyticsPage() {
  const navigate = useNavigate()

  const [contests, setContests] =
    useState<ContestRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [realtimeStatus, setRealtimeStatus] =
    useState('연결 중')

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
            : '데이터를 불러오지 못했습니다.'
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
      .channel('contests-analytics-realtime')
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

  // 기존 통계 계산 방식 유지
  const analytics = useMemo(
    () => analyzeContests(contests),
    [contests]
  )

  const stats = [
    {
      label: '전체 공모전',
      value: `${analytics.total}개`,
    },
    {
      label: '접수 중인 공모전',
      value: `${analytics.active}개`,
    },
    {
      label: '14일 이내 마감',
      value: `${analytics.upcoming}개`,
    },
    {
      label: '평균 총상금',
      value: formatMoney(analytics.averagePrize),
    },
  ]

  const prizeData = analytics.prizeBands.filter(
    (item) => item.count > 0
  )

  const monthlyData = analytics.monthlyDeadlines

  return (
    <div className="min-h-screen bg-[#F5F6F3] text-[#1B1F1D]">
      {/* 기존 홈페이지와 동일한 헤더 */}
      <Header
        onFindContests={() => navigate('/contests')}
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">

        {/* 페이지 소개 */}
        <header>
          <Link
            to="/"
            className="text-sm font-semibold text-[#1F4D3A] hover:underline"
          >
            ← 메인 페이지로 돌아가기
          </Link>

          <div className="mt-8">
            <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#1F4D3A]">
              공모전 현황
            </p>

            <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[36px]">
              공모전 데이터 분석
            </h1>

            <p className="word-keep mt-3 max-w-2xl text-sm leading-7 text-[#565E59] sm:text-[15px]">
              현재 등록된 공모전의 분야, 참가 대상,
              제출물, 상금 및 마감일 분포를 확인해 보세요.
            </p>

            <p className="mt-3 flex items-center gap-2 text-xs text-[#565E59]">
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeStatus === '연결됨'
                    ? 'bg-[#56876F]'
                    : 'bg-[#BCC4BF]'
                }`}
              />

              실시간 데이터 연결: {realtimeStatus}
            </p>
          </div>
        </header>

        {loading ? (
          <div className="mt-10 rounded-lg border border-[#D8DDD9] bg-white p-10 text-center text-sm text-[#565E59]">
            공모전 데이터를 불러오는 중입니다...
          </div>
        ) : error ? (
          <div className="mt-10 rounded-lg border border-[#D8DDD9] bg-white p-6 text-sm text-[#1B1F1D]">
            데이터 조회 오류: {error}
          </div>
        ) : (
          <>
            {/* 통계 요약: 큰 카드 대신 하나의 띠 형태 */}
            <section className="mt-8">
              <h2 className="mb-4 text-lg font-bold tracking-[-0.02em]">
                등록 공모전 현황
              </h2>

              <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-[#D8DDD9] bg-white md:grid-cols-4">
                {stats.map((stat, index) => (
                  <div
                    key={stat.label}
                    className={`flex min-w-0 flex-col justify-between p-4 sm:p-5 ${
                      index % 2 === 1
                        ? 'border-l border-[#D8DDD9]'
                        : ''
                    } ${
                      index >= 2
                        ? 'border-t border-[#D8DDD9] md:border-t-0'
                        : ''
                    } ${
                      index === 2
                        ? 'md:border-l md:border-[#D8DDD9]'
                        : ''
                    }`}
                  >
                    <p className="text-xs font-medium text-[#565E59] sm:text-sm">
                      {stat.label}
                    </p>

                    <p className="mt-4 break-words text-xl font-bold tracking-[-0.02em] text-[#1F4D3A] sm:text-2xl">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <p className="word-keep mt-3 text-xs leading-6 text-[#565E59]">
                접수 중인 공모전은 시작일과 마감일이
                모두 등록된 공모전을 기준으로 계산합니다.
                평균 총상금은 금액이 입력된{' '}
                {analytics.knownPrizeCount}개 공모전을
                기준으로 산정합니다.
              </p>
            </section>

            {/* 분석 차트 */}
            <section className="mt-12">
              <div className="mb-6">
                <h2 className="text-[22px] font-bold tracking-[-0.02em] sm:text-[28px]">
                  공모전 분포
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#565E59]">
                  현재 등록된 공모전 데이터를 항목별로
                  집계한 결과입니다.
                </p>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">

                {/* 분야별 공모전 */}
                <ChartPanel
                  title="분야별 공모전 수"
                  description="여러 분야에 해당하는 공모전은 중복 집계됩니다. 상위 10개 분야를 표시합니다."
                >
                  <CategoryBarChart
                    items={analytics.tags}
                    color={COLORS.primary}
                  />
                </ChartPanel>

                {/* 참가 대상별 공모전 */}
                <ChartPanel
                  title="참가 대상별 공모전 수"
                  description="여러 참가 대상에 해당하는 공모전은 각각 집계됩니다. 상위 10개 대상을 표시합니다."
                >
                  <CategoryBarChart
                    items={analytics.targets}
                    color={COLORS.greenMedium}
                  />
                </ChartPanel>

                {/* 제출물 유형별 공모전 */}
                <ChartPanel
                  title="제출물 유형별 공모전 수"
                  description="각 제출물 유형이 필요한 공모전의 수입니다. 상위 10개 유형을 표시합니다."
                >
                  <CategoryBarChart
                    items={analytics.submissions}
                    color={COLORS.greenLight}
                  />
                </ChartPanel>

                {/* 총상금 구간별 분포 */}
                <ChartPanel
                  title="총상금 구간별 분포"
                  description="공모전별 총상금을 기준으로 집계합니다. 금액 정보가 없으면 미정으로 분류합니다."
                >
                  {prizeData.length > 0 ? (
                    <>
                      <div className="mx-auto h-[200px] w-full max-w-[320px] sm:h-[260px]">
                        <ResponsiveContainer
                          width="100%"
                          height="100%"
                        >
                          <PieChart>
                            <Pie
                              data={prizeData}
                              dataKey="count"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={48}
                              outerRadius={75}
                              paddingAngle={2}
                              isAnimationActive={false}
                            >
                              {prizeData.map((item) => {
                                const index =
                                  analytics.prizeBands.findIndex(
                                    (band) =>
                                      band.name === item.name
                                  )

                                return (
                                  <Cell
                                    key={item.name}
                                    fill={
                                      PIE_COLORS[
                                        index %
                                        PIE_COLORS.length
                                      ]
                                    }
                                  />
                                )
                              })}
                            </Pie>

                            <Tooltip
                              formatter={(value) =>
                                `${value}개`
                              }
                              contentStyle={{
                                border: `1px solid ${COLORS.border}`,
                                borderRadius: 6,
                                boxShadow: 'none',
                                fontSize: 12,
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* 직접 구성한 범례 */}
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {prizeData.map((item) => {
                          const index =
                            analytics.prizeBands.findIndex(
                              (band) =>
                                band.name === item.name
                            )

                          return (
                            <div
                              key={item.name}
                              className="flex min-w-0 items-center justify-between gap-3 border-b border-[#D8DDD9] py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="h-3 w-3 shrink-0 rounded-sm"
                                  style={{
                                    backgroundColor:
                                      PIE_COLORS[
                                        index %
                                        PIE_COLORS.length
                                      ],
                                  }}
                                />

                                <span className="word-keep text-xs text-[#565E59]">
                                  {item.name}
                                </span>
                              </div>

                              <span className="shrink-0 font-mono-brand text-xs font-semibold text-[#1B1F1D]">
                                {item.count}개
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="py-8 text-center text-sm text-[#565E59]">
                      분석할 데이터가 없습니다.
                    </p>
                  )}
                </ChartPanel>

                {/* 월별 마감 공모전 */}
                <ChartPanel
                  title="월별 마감 공모전 수"
                  description="접수 시작일이 아닌 마감일을 기준으로 월별 공모전 수를 집계합니다."
                >
                  {monthlyData.length > 0 ? (
                    <div className="h-[220px] w-full min-w-0 sm:h-[300px]">
                      <ResponsiveContainer
                        width="100%"
                        height="100%"
                      >
                        <LineChart
                          data={monthlyData}
                          margin={{
                            top: 12,
                            right: 12,
                            bottom: 5,
                            left: -20,
                          }}
                        >
                          <CartesianGrid
                            stroke="#E1E6E2"
                            strokeDasharray="3 3"
                          />

                          <XAxis
                            dataKey="name"
                            tick={{
                              fontSize: 10,
                              fill: COLORS.muted,
                            }}
                            tickMargin={8}
                            minTickGap={14}
                            tickLine={false}
                            axisLine={{
                              stroke: COLORS.border,
                            }}
                          />

                          <YAxis
                            allowDecimals={false}
                            tick={{
                              fontSize: 11,
                              fill: COLORS.muted,
                            }}
                            tickLine={false}
                            axisLine={{
                              stroke: COLORS.border,
                            }}
                          />

                          <Tooltip
                            formatter={(value) =>
                              `${value}개`
                            }
                            contentStyle={{
                              border: `1px solid ${COLORS.border}`,
                              borderRadius: 6,
                              boxShadow: 'none',
                              fontSize: 12,
                            }}
                          />

                          <Line
                            type="monotone"
                            dataKey="count"
                            stroke={COLORS.primary}
                            strokeWidth={2.5}
                            dot={{
                              r: 4,
                              fill: '#FFFFFF',
                              stroke: COLORS.primary,
                              strokeWidth: 2,
                            }}
                            activeDot={{
                              r: 6,
                              fill: COLORS.primary,
                            }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-[#565E59]">
                      분석할 데이터가 없습니다.
                    </p>
                  )}
                </ChartPanel>

              </div>
            </section>

            {/* 데이터 안내 */}
            <div className="mt-8 border-t border-[#D8DDD9] pt-5">
              <p className="word-keep text-xs leading-6 text-[#565E59]">
                본 통계에는 현재 등록된 공모전 데이터가
                사용됩니다. 동일 공모전이 여러 분야 및
                참가 대상에 속할 수 있으므로 항목별 합계는
                전체 공모전 수와 다를 수 있습니다.
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default AnalyticsPage

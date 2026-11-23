
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Link } from 'react-router'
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

const PIE_COLORS = [
  '#2563eb',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
]

function formatMoney(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return '정보 없음'
  }

  return `${Math.round(value).toLocaleString('ko-KR')}원`
}

// 그래프 카드 공통 컴포넌트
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
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
        {title}
      </h2>

      <p className="mt-1.5 text-xs leading-5 text-slate-500 sm:mt-2 sm:text-sm sm:leading-6">
        {description}
      </p>

      <div className="mt-4 min-w-0 sm:mt-5">
        {children}
      </div>
    </section>
  )
}

// 분야·참가 대상·제출물 유형 그래프
function CategoryBarChart({
  items,
  color,
}: {
  items: ChartItem[]
  color: string
}) {
  const data = items.slice(0, 10)

  const desktopHeight = Math.max(
    180,
    data.length * 40 + 45
  )

  const maxCount = Math.max(
    1,
    ...data.map((item) => item.count)
  )

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-400">
        분석할 데이터가 없습니다.
      </p>
    )
  }

  return (
    <>
      {/* 모바일: 왼쪽 정렬 막대그래프 */}
      <div className="space-y-4 sm:hidden">
        {data.map((item) => (
          <div
            key={item.name}
            className="min-w-0"
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <span className="min-w-0 break-words text-xs font-medium leading-5 text-slate-700">
                {item.name}
              </span>

              <span className="shrink-0 text-xs font-semibold leading-5 text-slate-700">
                {item.count}개
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(
                    0,
                    (item.count / maxCount) * 100
                  )}%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* 태블릿·데스크톱: 기존 가로 막대그래프 */}
      <div
        className="hidden w-full min-w-0 sm:block"
        style={{ height: desktopHeight }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{
              top: 3,
              right: 10,
              bottom: 0,
              left: 0,
            }}
            barCategoryGap="20%"
          >
            <CartesianGrid
              stroke="#e2e8f0"
              strokeDasharray="3 3"
              horizontal={false}
            />

            <XAxis
              type="number"
              allowDecimals={false}
              tick={{
                fontSize: 11,
                fill: '#64748b',
              }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
            />

            <YAxis
              type="category"
              dataKey="name"
              width={100}
              interval={0}
              tick={{
                fontSize: 11,
                fill: '#475569',
              }}
              tickLine={false}
              axisLine={false}
            />

            <Tooltip
              formatter={(value) => `${value}개`}
            />

            <Bar
              dataKey="count"
              fill={color}
              radius={[0, 5, 5, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

function AnalyticsPage() {
  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] =
    useState('연결 중')

  // Supabase 조회 및 실시간 구독
  useEffect(() => {
    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const data = await getContests()

        if (!active || currentRequest !== requestId) {
          return
        }

        setContests(data)
        setError(null)
      } catch (err) {
        if (!active || currentRequest !== requestId) {
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : '데이터를 불러오지 못했습니다.'
        )
      } finally {
        if (active && currentRequest === requestId) {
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

  // 기존 분석 함수 유지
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
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1180px] px-4 py-7 sm:px-5 sm:py-10">
        <Link
          to="/"
          className="text-sm font-medium text-blue-600"
        >
          ← 메인 페이지로 돌아가기
        </Link>

        {/* 페이지 소개 */}
        <header className="mt-7 sm:mt-8">
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            공모전 데이터 분석
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500 sm:mt-3">
            등록된 공모전 데이터를 분야, 참가 대상,
            제출물, 상금 및 마감일 기준으로 분석합니다.
          </p>

          <p className="mt-2 text-xs text-slate-400 sm:mt-3">
            실시간 연결: {realtimeStatus}
          </p>
        </header>

        {loading ? (
          <p className="mt-12 text-center text-sm text-slate-500">
            데이터를 불러오는 중입니다...
          </p>
        ) : error ? (
          <div className="mt-8 rounded-xl bg-red-50 p-5 text-sm text-red-600">
            데이터 조회 오류: {error}
          </div>
        ) : (
          <>
            {/* 모바일 통계 2×2 */}
            <section className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="flex h-[100px] min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:h-[132px] sm:p-6"
                >
                  <p className="text-xs font-medium leading-5 text-slate-500 sm:text-sm">
                    {stat.label}
                  </p>

                  <p className="break-words text-lg font-bold leading-tight text-slate-900 sm:text-2xl">
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            {/* 집계 기준 */}
            <p className="mt-3 text-xs leading-5 text-slate-500 sm:mt-4 sm:text-sm">
              접수 중인 공모전은 시작일과 마감일이
              모두 등록된 공모전을 기준으로 계산합니다.
              평균 총상금은 금액이 입력된{' '}
              {analytics.knownPrizeCount}개 공모전을
              기준으로 산정합니다.
            </p>

            {/* 분석 그래프 */}
            <div className="mt-6 grid min-w-0 grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
              <ChartPanel
                title="분야별 공모전 수"
                description="하나의 공모전에 여러 분야가 등록될 수 있어 중복 집계됩니다. 상위 10개 분야를 표시합니다."
              >
                <CategoryBarChart
                  items={analytics.tags}
                  color="#2563eb"
                />
              </ChartPanel>

              <ChartPanel
                title="참가 대상별 공모전 수"
                description="여러 참가 대상에 해당하는 공모전은 각각의 대상에 집계됩니다. 상위 10개 대상을 표시합니다."
              >
                <CategoryBarChart
                  items={analytics.targets}
                  color="#8b5cf6"
                />
              </ChartPanel>

              <ChartPanel
                title="제출물 유형별 공모전 수"
                description="각 제출물 유형이 필요한 공모전의 수입니다. 상위 10개 유형을 표시합니다."
              >
                <CategoryBarChart
                  items={analytics.submissions}
                  color="#10b981"
                />
              </ChartPanel>

              {/* 상금 분포 */}
              <ChartPanel
                title="총상금 구간별 분포"
                description="공모전별 총상금 기준이며, 금액이 없는 공모전은 미정으로 분류합니다."
              >
                {prizeData.length > 0 ? (
                  <>
                    <div className="mx-auto h-[190px] w-full max-w-[320px] sm:h-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={prizeData}
                            dataKey="count"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={46}
                            outerRadius={73}
                            paddingAngle={1}
                            isAnimationActive={false}
                          >
                            {prizeData.map((item) => {
                              const index =
                                analytics.prizeBands.findIndex(
                                  (band) => band.name === item.name
                                )

                              return (
                                <Cell
                                  key={item.name}
                                  fill={
                                    PIE_COLORS[
                                      index % PIE_COLORS.length
                                    ]
                                  }
                                />
                              )
                            })}
                          </Pie>

                          <Tooltip
                            formatter={(value) => `${value}개`}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {prizeData.map((item) => {
                        const index =
                          analytics.prizeBands.findIndex(
                            (band) => band.name === item.name
                          )

                        return (
                          <div
                            key={item.name}
                            className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-sm"
                                style={{
                                  backgroundColor:
                                    PIE_COLORS[
                                      index % PIE_COLORS.length
                                    ],
                                }}
                              />

                              <span className="break-words text-xs text-slate-600">
                                {item.name}
                              </span>
                            </div>

                            <span className="shrink-0 text-xs font-semibold text-slate-800">
                              {item.count}개
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-400">
                    분석할 데이터가 없습니다.
                  </p>
                )}
              </ChartPanel>

              {/* 월별 마감 */}
              <ChartPanel
                title="월별 마감 공모전 수"
                description="접수 마감일이 등록된 공모전을 월별로 집계합니다. 접수 시작일이 아닌 마감일 기준입니다."
              >
                {monthlyData.length > 0 ? (
                  <div className="h-[210px] w-full min-w-0 sm:h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={monthlyData}
                        margin={{
                          top: 10,
                          right: 10,
                          bottom: 3,
                          left: -20,
                        }}
                      >
                        <CartesianGrid
                          stroke="#e2e8f0"
                          strokeDasharray="3 3"
                        />

                        <XAxis
                          dataKey="name"
                          tick={{
                            fontSize: 10,
                            fill: '#64748b',
                          }}
                          tickMargin={8}
                          minTickGap={14}
                          tickLine={false}
                        />

                        <YAxis
                          allowDecimals={false}
                          tick={{
                            fontSize: 11,
                            fill: '#64748b',
                          }}
                          tickLine={false}
                        />

                        <Tooltip
                          formatter={(value) => `${value}개`}
                        />

                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke="#2563eb"
                          strokeWidth={3}
                          dot={{
                            r: 4,
                            fill: '#ffffff',
                            strokeWidth: 2,
                          }}
                          activeDot={{ r: 6 }}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-400">
                    분석할 데이터가 없습니다.
                  </p>
                )}
              </ChartPanel>
            </div>

            <p className="mt-6 text-xs leading-5 text-slate-500 sm:mt-8 sm:leading-6">
              본 통계에는 테스트 공모전을 포함한 현재
              등록 데이터가 사용됩니다.
              데이터가 적은 단계에서는 전체 공모전
              시장의 경향을 대표하지 않습니다.
            </p>
          </>
        )}
      </main>
    </div>
  )
}

export default AnalyticsPage

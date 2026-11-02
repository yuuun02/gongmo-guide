
import { useEffect, useMemo, useState } from 'react'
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
  Legend,
  ResponsiveContainer,
} from 'recharts'

import { supabase } from '../lib/supabase'
import {
  getContests,
  type ContestRecord,
} from '../lib/contests'
import {
  analyzeContests,
  type ChartItem,
} from '../lib/analytics'

const PIE_COLORS = [
  '#2563eb',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
]

function formatMoney(value: number | null) {
  if (value === null) return '정보 없음'

  return `${Math.round(value).toLocaleString('ko-KR')}원`
}

type ChartPanelProps = {
  title: string
  description: string
  children: React.ReactNode
}

function ChartPanel({
  title,
  description,
  children,
}: ChartPanelProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">
        {title}
      </h2>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        {description}
      </p>

      <div className="mt-6 h-[300px] w-full">
        {children}
      </div>
    </section>
  )
}

function EmptyChart() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-slate-400">
      집계할 데이터가 없습니다.
    </div>
  )
}

function CategoryBarChart({
  data,
  color = '#2563eb',
}: {
  data: ChartItem[]
  color?: string
}) {
  if (data.length === 0) return <EmptyChart />

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data.slice(0, 10)}
        layout="vertical"
        margin={{ top: 5, right: 20, bottom: 5, left: 5 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          horizontal={false}
        />
        <XAxis
          type="number"
          allowDecimals={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={110}
          tick={{ fontSize: 11 }}
        />
        <Tooltip />
        <Bar
          dataKey="count"
          name="공모전 수"
          fill={color}
          radius={[0, 5, 5, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

function AnalyticsPage() {
  const [contests, setContests] = useState<ContestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] =
    useState('연결 중')

  // Supabase 전체 데이터 조회 및 Realtime 연결
  useEffect(() => {
    let active = true
    let requestId = 0

    async function loadContests() {
      const currentRequest = ++requestId

      try {
        const data = await getContests()

        if (!active || currentRequest !== requestId) return

        setContests(data)
        setError(null)
      } catch (err) {
        if (!active || currentRequest !== requestId) return

        setError(
          err instanceof Error
            ? err.message
            : '데이터 조회에 실패했습니다.'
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

  const analytics = useMemo(
    () => analyzeContests(contests),
    [contests]
  )

  const summaryCards = [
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

  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <main className="mx-auto max-w-[1180px] px-5 py-10">
        <Link
          to="/"
          className="text-sm font-medium text-blue-600"
        >
          ← 메인 페이지로 돌아가기
        </Link>

        <div className="mt-8">
          <h1 className="text-3xl font-extrabold text-slate-900">
            공모전 데이터 분석
          </h1>

          <p className="mt-3 text-sm text-slate-500">
            등록된 공모전 데이터를 분야, 참가 대상,
            제출물, 상금 및 마감일 기준으로 분석합니다.
          </p>

          <p className="mt-3 text-xs text-slate-400">
            실시간 연결: {realtimeStatus}
          </p>
        </div>

        {loading && (
          <p className="mt-12 text-center text-slate-500">
            분석 데이터를 불러오는 중입니다...
          </p>
        )}

        {!loading && error && (
          <div className="mt-8 rounded-xl bg-red-50 p-6 text-red-600">
            데이터 조회 오류: {error}
          </div>
        )}

        {!loading && !error && (
          <>
            {/* 요약 통계 */}
            <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {summaryCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <p className="text-sm font-semibold text-slate-500">
                    {card.label}
                  </p>

                  <p className="mt-4 break-words text-2xl font-extrabold text-slate-900">
                    {card.value}
                  </p>
                </div>
              ))}
            </section>

            <p className="mt-4 text-xs leading-6 text-slate-500">
              접수 중은 시작일과 마감일이 모두 등록된
              공모전을 기준으로 계산합니다.
              평균 총상금은 금액이 입력된
              {` ${analytics.knownPrizeCount}개`} 공모전을
              기준으로 산정합니다.
            </p>

            {/* 데이터 시각화 */}
            <section className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">

              <ChartPanel
                title="분야별 공모전 수"
                description="공모전 하나에 여러 분야가 등록될 수 있으므로 중복 집계합니다. 상위 10개 분야를 표시합니다."
              >
                <CategoryBarChart
                  data={analytics.tags}
                  color="#2563eb"
                />
              </ChartPanel>

              <ChartPanel
                title="참가 대상별 공모전 수"
                description="여러 참가 대상에 해당하는 공모전은 각각의 대상에 집계합니다. 상위 10개 대상을 표시합니다."
              >
                <CategoryBarChart
                  data={analytics.targets}
                  color="#8b5cf6"
                />
              </ChartPanel>

              <ChartPanel
                title="제출물 유형별 공모전 수"
                description="각 제출물 유형이 필요한 공모전의 수입니다. 상위 10개 유형을 표시합니다."
              >
                <CategoryBarChart
                  data={analytics.submissions}
                  color="#10b981"
                />
              </ChartPanel>

              <ChartPanel
                title="총상금 구간별 분포"
                description="공모전별 총상금 기준이며, 금액이 없는 공모전은 미정으로 분류합니다."
              >
                {analytics.prizeBands.length === 0 ? (
                  <EmptyChart />
                ) : (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={analytics.prizeBands}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={48}
                        outerRadius={83}
                      >
                        {analytics.prizeBands.map((item, index) => (
                          <Cell
                            key={item.name}
                            fill={
                              PIE_COLORS[index % PIE_COLORS.length]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend
                        verticalAlign="bottom"
                        wrapperStyle={{ fontSize: 11 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>

              <div className="lg:col-span-2">
                <ChartPanel
                  title="월별 마감 공모전 수"
                  description="접수 마감일이 등록된 공모전을 월별로 집계합니다. 접수 시작일이 아닌 마감일 기준입니다."
                >
                  {analytics.monthlyDeadlines.length === 0 ? (
                    <EmptyChart />
                  ) : (
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <LineChart
                        data={analytics.monthlyDeadlines}
                        margin={{
                          top: 10,
                          right: 25,
                          bottom: 10,
                          left: 0,
                        }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                        />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis
                          allowDecimals={false}
                        />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="count"
                          name="마감 공모전 수"
                          stroke="#2563eb"
                          strokeWidth={3}
                          dot={{ r: 5 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </ChartPanel>
              </div>
            </section>

            <p className="mt-6 text-xs leading-6 text-slate-500">
              본 통계에는 테스트 공모전을 포함한 현재
              등록 데이터가 사용됩니다.
              데이터가 적은 단계에서는 전체 공모전 시장의
              경향을 대표하지 않습니다.
            </p>
          </>
        )}
      </main>
    </div>
  )
}

export default AnalyticsPage

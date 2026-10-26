
import { useEffect, useState } from 'react'
import HomePage from './pages/HomePage'
import { supabase } from './lib/supabase'

type DbContest = {
  id: number
  title: string
}

function App() {
  const [contests, setContests] = useState<DbContest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function fetchContests() {
      const { data, error } = await supabase
        .from('contests')
        .select('id, title')
        .order('id', { ascending: false })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setContests(data ?? [])
      }

      setLoading(false)
    }

    void fetchContests()

    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <section className="border-b border-blue-200 bg-blue-50 px-6 py-5">
        <div className="mx-auto max-w-[1180px]">
          <h2 className="mb-3 text-lg font-bold text-blue-900">
            Supabase 데이터베이스 연결 테스트
          </h2>

          {loading && (
            <p>데이터를 불러오는 중입니다...</p>
          )}

          {error && (
            <p className="text-red-600">
              연결 오류: {error}
            </p>
          )}

          {!loading && !error && (
            <div>
              <p className="mb-2 font-semibold text-green-700">
                데이터 조회 성공! ({contests.length}개)
              </p>

              {contests.map((contest) => (
                <p key={contest.id} className="text-slate-700">
                  {contest.id}. {contest.title}
                </p>
              ))}
            </div>
          )}
        </div>
      </section>

      <HomePage />
    </>
  )
}

export default App

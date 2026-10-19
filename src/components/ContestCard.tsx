
import type { Contest } from '../types/contest'

type ContestCardProps = {
  contest: Contest
  remaining: number
}

function ContestCard({ contest, remaining }: ContestCardProps) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div
        className={`relative flex h-[185px] items-center justify-center overflow-hidden bg-gradient-to-br ${contest.gradient}`}
      >
        <div className="absolute -right-8 -top-14 h-44 w-44 rounded-full border-[25px] border-white/10" />
        <div className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-white/10 blur-xl" />

        <span className="relative text-[82px] drop-shadow-xl transition-transform duration-300 group-hover:scale-110">
          {contest.image}
        </span>

        <span
          className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-extrabold shadow-sm ${
            remaining < 0
              ? 'bg-slate-100 text-slate-600'
              : remaining <= 14
                ? 'bg-white text-red-600'
                : 'bg-white text-blue-700'
          }`}
        >
          {remaining < 0 ? '마감' : `D-${remaining}`}
        </span>
      </div>

      <div className="flex min-h-[220px] flex-col p-5">
        <h3 className="line-clamp-2 min-h-[48px] text-[17px] font-extrabold leading-6 text-slate-900">
          {contest.title}
        </h3>

        <p className="mt-2 line-clamp-1 text-xs text-slate-500">
          {contest.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {contest.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-600"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              총 상금
            </span>
            <span className="text-sm font-extrabold text-[#14254a]">
              {contest.prize}
            </span>
          </div>

          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-500">
              {contest.target}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-400">
              {contest.deadline} 마감
            </p>
          </div>
        </div>
      </div>
    </article>
  )
}

export default ContestCard

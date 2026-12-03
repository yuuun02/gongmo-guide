
function AdBanner() {
  return (
    <aside
      aria-label="제휴 광고 배너 시연 영역"
      className="overflow-hidden rounded-lg border border-dashed border-[#B4C7BB] bg-[#EAF0EB] p-5 sm:p-7"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        {/* 왼쪽: 배너 설명 */}
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#D5E5D9] px-2.5 py-1 font-mono-brand text-[11px] font-semibold tracking-[0.08em] text-[#1F4D3A]">
              AD SPACE
            </span>

            <span className="text-[11px] font-medium text-[#657D6D]">
              DEMO
            </span>
          </div>

          <h2 className="word-keep text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#1F4D3A] sm:text-[24px]">
            당신의 공모전을
            <br className="sm:hidden" />
            {' '}더 많은 참가자에게
          </h2>

          <p className="word-keep mt-3 max-w-[600px] text-[13px] leading-6 text-[#52695A] sm:text-sm">
            공모전 주최 기관 및 교육·취업 서비스를 위한
            제휴 홍보 공간입니다.
          </p>

          <p className="mt-4 text-[11px] text-[#657D6D]">
            시연용 배너 · 실제 광고가 아닙니다.
          </p>
        </div>

        {/* 오른쪽: 광고 영역 시각화 */}
        <div className="flex h-[116px] w-full shrink-0 items-center justify-center rounded-md border border-[#C5D5C9] bg-white/70 sm:h-[136px] sm:w-[210px]">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#DCEAE0]">
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#1F4D3A"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 11v2" />
                <path d="M6 9v6" />
                <path d="m6 9 11-5v16L6 15Z" />
                <path d="M9 16.5 11 21h3l-2.5-5.7" />
                <path d="M20 9a4 4 0 0 1 0 6" />
              </svg>
            </div>

            <p className="text-[12px] font-bold text-[#1F4D3A]">
              제휴 광고 영역
            </p>

            <p className="mt-1 font-mono-brand text-[10px] text-[#789082]">
              YOUR BRAND HERE
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}

export default AdBanner

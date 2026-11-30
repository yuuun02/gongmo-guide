
import {
  toggleFavorite,
  useFavorites,
} from '../lib/favorites'

type FavoriteButtonProps = {
  contestId: number
  compact?: boolean
  className?: string
}

function FavoriteButton({
  contestId,
  compact = false,
  className = '',
}: FavoriteButtonProps) {
  const favoriteIds = useFavorites()
  const saved = favoriteIds.includes(contestId)

  function handleClick() {
    const success = toggleFavorite(contestId)

    if (!success) {
      window.alert(
        '즐겨찾기를 저장하지 못했습니다. 브라우저 저장소 설정을 확인해 주세요.'
      )
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={
        saved
          ? '즐겨찾기에서 제거'
          : '즐겨찾기에 추가'
      }
      aria-pressed={saved}
      title={
        saved
          ? '즐겨찾기 해제'
          : '즐겨찾기 추가'
      }
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-[#BCC4BF] bg-white font-semibold text-[#1F4D3A] shadow-sm transition-colors hover:border-[#1F4D3A] hover:bg-[#F1F5F2] ${
        compact
          ? 'h-10 w-10'
          : 'min-h-11 px-4 py-2.5 text-sm'
      } ${className}`}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill={saved ? '#F2B705' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" />
      </svg>

      {!compact && (
        <span>
          {saved ? '저장됨' : '즐겨찾기'}
        </span>
      )}
    </button>
  )
}

export default FavoriteButton

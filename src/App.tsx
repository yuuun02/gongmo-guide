
import {
  BrowserRouter,
  Route,
  Routes,
  useParams,
} from 'react-router'

import HomePage from './pages/HomePage'
import ContestListPage from './pages/ContestListPage'
import ContestDetailPage from './pages/ContestDetailPage'
import ComparePage from './pages/ComparePage'
import AnalyticsPage from './pages/AnalyticsPage'
import AboutPage from './pages/AboutPage'
import FavoritesPage from './pages/FavoritesPage'

import FavoriteButton from './components/FavoriteButton'

function ContestDetailWithFavorite() {
  const { id } = useParams()
  const contestId = Number(id)

  const validId =
    Number.isSafeInteger(contestId) &&
    contestId > 0

  return (
    <>
      <ContestDetailPage />

      {validId && (
        <div className="fixed bottom-5 right-5 z-40">
          <FavoriteButton
            contestId={contestId}
            className="shadow-lg"
          />
        </div>
      )}
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<HomePage />}
        />

        <Route
          path="/contests"
          element={<ContestListPage />}
        />

        <Route
          path="/contests/:id"
          element={<ContestDetailWithFavorite />}
        />

        <Route
          path="/compare"
          element={<ComparePage />}
        />

        <Route
          path="/analytics"
          element={<AnalyticsPage />}
        />

        <Route
          path="/about"
          element={<AboutPage />}
        />

        <Route
          path="/favorites"
          element={<FavoritesPage />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App

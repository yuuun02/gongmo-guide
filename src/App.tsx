
import { BrowserRouter, Routes, Route } from 'react-router'

import HomePage from './pages/HomePage'
import ContestListPage from './pages/ContestListPage'
import ContestDetailPage from './pages/ContestDetailPage'
import ComparePage from './pages/ComparePage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />

        <Route
          path="/contests"
          element={<ContestListPage />}
        />

        <Route
          path="/contests/:id"
          element={<ContestDetailPage />}
        />

        <Route
          path="/compare"
          element={<ComparePage />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App

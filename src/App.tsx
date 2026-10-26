
import { BrowserRouter, Routes, Route } from 'react-router'

import HomePage from './pages/HomePage'
import ContestListPage from './pages/ContestListPage'
import ContestDetailPage from './pages/ContestDetailPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/contests" element={<ContestListPage />} />
        <Route
          path="/contests/:id"
          element={<ContestDetailPage />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App

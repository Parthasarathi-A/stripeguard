import { BrowserRouter, Routes, Route } from "react-router-dom"
import Layout from "@/components/Layout"
import HomePage from "@/pages/HomePage"
import InstallationsPage from "@/pages/InstallationsPage"
import InstallationDetailPage from "@/pages/InstallationDetailPage"
import ReleasesPage from "@/pages/ReleasesPage"
import NotFoundPage from "@/pages/NotFoundPage"

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/installations" element={<InstallationsPage />} />
          <Route path="/installations/:id" element={<InstallationDetailPage />} />
          <Route path="/releases" element={<ReleasesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
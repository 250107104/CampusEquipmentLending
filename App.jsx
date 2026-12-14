import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import CataloguePage from './pages/CataloguePage.jsx';
import EquipmentDetailPage from './pages/EquipmentDetailPage.jsx';
import MyLoansPage from './pages/MyLoansPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RequestsPage from './pages/coordinator/RequestsPage.jsx';
import ManageEquipmentPage from './pages/coordinator/ManageEquipmentPage.jsx';
import EquipmentFormPage from './pages/coordinator/EquipmentFormPage.jsx';

// Не вошёл — отправляем на /login и запоминаем, куда он хотел попасть.
function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

// Страницы координатора недоступны студенту даже по прямой ссылке.
function RequireCoordinator({ children }) {
  const { isCoordinator } = useAuth();
  if (!isCoordinator) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<CataloguePage />} />
        <Route path="equipment/:id" element={<EquipmentDetailPage />} />
        <Route path="my-loans" element={<MyLoansPage />} />
        <Route path="requests" element={<RequireCoordinator><RequestsPage /></RequireCoordinator>} />
        <Route path="manage" element={<RequireCoordinator><ManageEquipmentPage /></RequireCoordinator>} />
        <Route path="manage/new" element={<RequireCoordinator><EquipmentFormPage /></RequireCoordinator>} />
        <Route path="manage/:id/edit" element={<RequireCoordinator><EquipmentFormPage /></RequireCoordinator>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

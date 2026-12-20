import { Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { GuestOnly, RequireAuth } from './components/routeGuards.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { DroneDetailPage } from './pages/DroneDetailPage.jsx';
import { EditDronePage, NewDronePage } from './pages/DroneFormPages.jsx';
import { FleetPage } from './pages/FleetPage.jsx';
import { FlightsPage } from './pages/FlightsPage.jsx';
import { MaintenancePage } from './pages/MaintenancePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export const App = () => (
  <Routes>
    <Route element={<GuestOnly />}>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Route>
    <Route element={<RequireAuth />}>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="/fleet" element={<FleetPage />} />
        <Route path="/fleet/new" element={<NewDronePage />} />
        <Route path="/fleet/:id" element={<DroneDetailPage />} />
        <Route path="/fleet/:id/edit" element={<EditDronePage />} />
        <Route path="/flights" element={<FlightsPage />} />
        <Route path="/maintenance" element={<MaintenancePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Route>
  </Routes>
);

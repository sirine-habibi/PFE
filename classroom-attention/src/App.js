import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import Home from "./component/Home";
import Login from "./component/login";
import AdminDashboard from "./dashboard/admin/AdminDashboard";
import SuperAdminDashboard from "./dashboard/super_admin/SuperAdminDashboard";
import GestionAdmins from "./dashboard/super_admin/GestionAdmins";
import GestionInstituts from "./dashboard/super_admin/GestionInstituts";
import Configuration from "./dashboard/super_admin/Configuration";
import CompleteProfile from "./pages/CompleteProfile";
import ChangePassword from "./pages/ChangePassword/ChangePassword";
import DetailsInstitut from "./pages/DetailsInstitut/DetailsInstitut";
import GestionReclamations from "./dashboard/admin/GestionReclamations";
import GestionReclamationsSuper from "./dashboard/super_admin/GestionReclamationsSuper";
import GestionDepartements from "./dashboard/admin/GestionDepartements"; // Importation du composant GestionDepartements
import ResponsableDashboard from "./dashboard/responsable/ResponsableDashboard";
import EnseignantDashboard from "./dashboard/enseignant/EnseignantDashboard";
import SalleMonitoring from "./component/SalleMonitoring";
import ForgotPassword from './component/ForgotPassword';
import { SocketProvider } from "./context/SocketContext";
// Protection des routes
function PrivateRoute({ children, requiredRole }) {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  if (!token) return <Navigate to="/login" />;
  if (requiredRole && role !== requiredRole) return <Navigate to="/login" />;

  return children;
}

function App() {
  return (
    <SocketProvider>
      <BrowserRouter>
        <Routes>
          {/* Page d'accueil */}
          <Route path="/" element={<Home />} />
          <Route path="/change-password" element={<ChangePassword />} />
          {/* Page login */}
          <Route path="/login" element={<Login />} />

          {/* Dashboard Super Admin — protégé */}
          <Route
            path="/dashboard/super_admin"
            element={
              <PrivateRoute requiredRole="super_admin">
                <SuperAdminDashboard />
              </PrivateRoute>
            }
          />
          <Route path="/dashboard/admin/departements" element={<PrivateRoute requiredRole="admin">
            <GestionDepartements />
          </PrivateRoute>
          }

          />
          {/* Dashboard Admin — protégé */}
          <Route
            path="/dashboard/admin"
            element={
              <PrivateRoute requiredRole="admin">
                <AdminDashboard />
              </PrivateRoute>
            }
          />
          <Route path="/admins" element={<GestionAdmins />} />
          <Route path="/instituts" element={<GestionInstituts />} />

          <Route path="/super-admin/configuration" element={<Configuration />} />
          <Route path="/complete-profile" element={<CompleteProfile />} />
          <Route path="/dashboard/institut/:id" element={<DetailsInstitut />} />

          <Route
            path="/dashboard/admin/reclamations"
            element={<GestionReclamations />}
          />
          <Route
            path="/dashboard/super_admin/reclamations"
            element={<GestionReclamationsSuper />}
          />
          <Route
            path="/dashboard/responsable"
            element={
              <PrivateRoute requiredRole="responsable">
                <ResponsableDashboard />
              </PrivateRoute>
            }
          />
          <Route path="/dashboard/enseignant" element={<EnseignantDashboard />} />
          <Route path="/salles/:id/monitoring" element={<SalleMonitoring />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Routes>
      </BrowserRouter>
    </SocketProvider>
  );
}

export default App;

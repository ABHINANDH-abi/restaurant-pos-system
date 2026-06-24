import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { useState } from "react"
import { AuthProvider } from "./context/AuthContext"
import { SocketProvider } from "./context/SocketContext"
import ProtectedRoute from "./components/ProtectedRoute"
import ServerSetup from "./pages/ServerSetup"

import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import Orders from "./pages/orders"
import Products from "./pages/products"
import Billing from "./pages/Billing"
import KitchenScreen from "./pages/KitchenScreen"
import EndOfDay from "./pages/EndOfDay"
import SalesReports from "./pages/SalesReports"
import Backoffice from "./pages/Backoffice"
import PreviousBills from "./pages/PreviousBills"
import Employees from "./pages/Employees"
import CustomerRating from "./pages/CustomerRating"
import HelpDesk from "./pages/HelpDesk"

// Detect if running as Capacitor APK (hostname is localhost or blank)
function isAPKMode() {
  const h = window.location.hostname
  return h === "localhost" || h === "127.0.0.1" || h === ""
}

function App() {
  // In APK mode, show Server Setup if no server IP is saved yet
  const [serverReady, setServerReady] = useState(
    !isAPKMode() || !!localStorage.getItem("pd_server_ip")
  )

  if (!serverReady) {
    return <ServerSetup onDone={() => setServerReady(true)} />
  }

  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />
            <Route path="/kitchen" element={<KitchenScreen />} />

            {/* Worker + Admin: Billing & Orders */}
            <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />

            {/* Admin and Worker: Dashboard (Tables Grid) */}
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/products" element={<ProtectedRoute adminOnly><Products /></ProtectedRoute>} />
            <Route path="/end-of-day" element={<ProtectedRoute adminOnly><EndOfDay /></ProtectedRoute>} />
            <Route path="/sales-reports" element={<ProtectedRoute adminOnly><SalesReports /></ProtectedRoute>} />
            <Route path="/backoffice" element={<ProtectedRoute adminOnly><Backoffice /></ProtectedRoute>} />
            <Route path="/previous-bills" element={<ProtectedRoute adminOnly><PreviousBills /></ProtectedRoute>} />
            <Route path="/employees" element={<ProtectedRoute adminOnly><Employees /></ProtectedRoute>} />
            <Route path="/help-desk" element={<ProtectedRoute adminOnly><HelpDesk /></ProtectedRoute>} />
            <Route path="/customer-rating/:orderId" element={<CustomerRating />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  )
}

export default App
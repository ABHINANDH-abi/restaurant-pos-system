import { Navigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

// adminOnly = true means only admins can access this route
export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, isAdmin } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/billing" replace />
  }

  return children
}

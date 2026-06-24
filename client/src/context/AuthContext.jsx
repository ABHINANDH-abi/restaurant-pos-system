import { createContext, useContext, useState, useEffect } from "react"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("pd_user")
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const login = (userData, token) => {
    localStorage.setItem("pd_user", JSON.stringify(userData))
    localStorage.setItem("pd_token", token)
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem("pd_user")
    localStorage.removeItem("pd_token")
    setUser(null)
  }

  const isAdmin = user?.role === "admin"
  const isWorker = user?.role === "worker" || user?.role === "cashier"

  return (
    <AuthContext.Provider value={{ user, login, logout, isAdmin, isWorker }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

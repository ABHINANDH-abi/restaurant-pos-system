import { useState } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { useAuth } from "../context/AuthContext"
import api from "../api"

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const res = await api.post("/auth/login", { email, password })
      if (res.data.success) {
        login(res.data.user, res.data.token)
        // Redirect both Admin and Worker to the main Tables Dashboard
        navigate("/", { replace: true })
      }
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Check your credentials.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glows */}
      <div className="absolute top-[-120px] left-[-100px] w-[500px] h-[500px] bg-orange-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-80px] right-[-80px] w-[400px] h-[400px] bg-amber-500/8 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md z-10 mx-auto">
        {/* Logo + Brand */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-zinc-700 shadow-2xl shadow-orange-500/10 mb-5">
            <img src="/logo.jpg" alt="Persian Qureshi Mandi" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-wide uppercase">Persian</h1>
          <h1 className="text-3xl font-black text-orange-500 tracking-wide uppercase leading-none">Qureshi Mandi</h1>
          <p className="text-zinc-500 text-sm mt-2 font-medium">Point of Sale System</p>
        </div>

        {/* Card */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-3xl p-8 shadow-2xl backdrop-blur">
          <h2 className="text-xl font-bold text-white mb-1">Welcome back</h2>
          <p className="text-zinc-500 text-sm mb-7">Sign in to access the POS</p>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Username or Email */}
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
                Username or Email Address
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. cashier1 or admin@mandhi.com"
                required
                autoFocus
                className="w-full bg-zinc-950 border border-zinc-800 text-white px-4 py-3 rounded-xl outline-none focus:border-orange-500 transition-all text-sm placeholder:text-zinc-600"
              />
            </div>

            {/* Password */}
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-zinc-950 border border-zinc-800 text-white px-4 py-3 rounded-xl outline-none focus:border-orange-500 transition-all text-sm placeholder:text-zinc-600"
              />
            </div>

            {/* Error */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-xl font-medium">
                ⚠️ {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-black font-extrabold py-3.5 rounded-xl transition-all shadow-lg shadow-orange-500/20 mt-2 text-sm tracking-wide"
            >
              {isLoading ? "Signing in..." : "Sign In →"}
            </button>
          </form>

          {/* Role hints */}
          <div className="mt-8 pt-6 border-t border-zinc-800 grid grid-cols-2 gap-3">
            <div className="bg-zinc-800/50 border border-zinc-800 rounded-xl p-3 text-center">
              <div className="text-orange-400 font-black text-xs uppercase tracking-wider mb-1">Admin</div>
              <p className="text-zinc-500 text-[10px] leading-relaxed">Full access — Dashboard, Products, Orders, Billing, Sales Reports</p>
            </div>
            <div className="bg-zinc-800/50 border border-zinc-800 rounded-xl p-3 text-center">
              <div className="text-blue-400 font-black text-xs uppercase tracking-wider mb-1">Worker</div>
              <p className="text-zinc-500 text-[10px] leading-relaxed">Limited access — Orders & Billing only</p>
            </div>
          </div>
        </div>

        <p className="text-center text-zinc-700 text-xs mt-6">
          Persian Qureshi Mandi POS v2.0 · Secure Login
        </p>
        <p className="text-center text-zinc-800 text-[10px] mt-2">
          Access from any device on the same Wi-Fi network
        </p>
      </div>
    </div>
  )
}

import { Link, useLocation, useNavigate } from "react-router-dom"
import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import api from "../api"
import {
  LayoutDashboard,
  ClipboardList,
  Package,
  Receipt,
  UtensilsCrossed,
  SunMedium,
  MoonStar,
  LogOut,
  ShieldCheck,
  Hammer,
  Settings,
  Download,
} from "lucide-react"

function Navigation({ onClose }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout, isAdmin } = useAuth()
  const [isSalesActive, setIsSalesActive] = useState(true)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [isInstalled, setIsInstalled] = useState(false)

  // Capture the PWA install prompt event
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener("beforeinstallprompt", handler)
    // Check if already installed (standalone mode)
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true)
    }
    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  const handleInstallApp = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === "accepted") {
      setInstallPrompt(null)
      setIsInstalled(true)
    }
  }

  useEffect(() => {
    const fetchShiftStatus = async () => {
      try {
        const res = await api.get("/dashboard/shift-status")
        setIsSalesActive(res.data.isSalesActive)
      } catch (e) {
        // Backend not ready yet — default to active
      }
    }
    fetchShiftStatus()
    const interval = setInterval(fetchShiftStatus, 5000)
    return () => clearInterval(interval)
  }, [])

  // Admin gets everything except deleted options, worker only gets Tables + Orders
  const primaryMenus = isAdmin
    ? [
        { name: "Tables", path: "/", icon: <LayoutDashboard size={20} /> },
        { name: "Orders", path: "/orders", icon: <ClipboardList size={20} /> },
        { name: "Products", path: "/products", icon: <Package size={20} /> },
        { name: "Billing", path: "/billing", icon: <Receipt size={20} /> },
        { name: "Backoffice", path: "/backoffice", icon: <Settings size={20} /> },
      ]
    : [
        { name: "Tables", path: "/", icon: <LayoutDashboard size={20} /> },
        { name: "Orders", path: "/orders", icon: <ClipboardList size={20} /> },
      ]

  const shiftMenus = isAdmin
    ? [
        { name: "End of Day", path: "/end-of-day", icon: <MoonStar size={20} /> },
      ]
    : []

  const isActive = (path) => location.pathname === path

  const handleLogout = () => {
    logout()
    if (onClose) onClose()
    navigate("/login", { replace: true })
  }

  return (
    <div className="w-72 h-full min-h-screen bg-zinc-900 border-r border-zinc-800 p-5 flex flex-col justify-between shrink-0 overflow-y-auto">

      {/* Top Section */}
      <div>
        {/* Brand Logo + Name */}
        <div className="flex items-center gap-3 mb-8">
          <img
            src="/logo.jpg"
            alt="Persian Qureshi Mandi Logo"
            className="w-12 h-12 rounded-xl object-cover border border-zinc-700 shadow-lg shadow-black/30 flex-shrink-0"
          />
          <div className="leading-tight">
            <h1 className="text-lg font-black text-white tracking-wide uppercase">Persian</h1>
            <h1 className="text-lg font-black text-orange-500 tracking-wide uppercase leading-none">Qureshi Mandi</h1>
          </div>
        </div>

        {/* Store Selector Dropdown */}
        <div className="mb-6 px-3">
          <label className="text-[10px] text-zinc-500 font-extrabold uppercase tracking-widest block mb-1">
            Active Store
          </label>
          <select
            value={localStorage.getItem("pd_store") || "Persian Qureshi Mandi - Kochi (HQ)"}
            onChange={(e) => {
              localStorage.setItem("pd_store", e.target.value);
              window.location.reload();
            }}
            className="w-full bg-zinc-800 text-white rounded-xl border border-zinc-700 px-3 py-2 text-xs font-bold focus:outline-none focus:border-orange-500 transition cursor-pointer"
          >
            <option value="Persian Qureshi Mandi - Kochi (HQ)">Kochi HQ</option>
            <option value="Persian Qureshi Mandi - Coimbatore">Coimbatore</option>
          </select>
        </div>

        {/* Logged-in user badge */}
        <div className={`flex items-center gap-2.5 mb-6 px-3 py-2.5 rounded-xl border ${
          isAdmin
            ? "bg-orange-500/10 border-orange-500/20"
            : "bg-blue-500/10 border-blue-500/20"
        }`}>
          {isAdmin
            ? <ShieldCheck size={16} className="text-orange-400 flex-shrink-0" />
            : <Hammer size={16} className="text-blue-400 flex-shrink-0" />
          }
          <div className="min-w-0">
            <p className="text-white font-bold text-xs truncate">{user?.name || "User"}</p>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${isAdmin ? "text-orange-400" : "text-blue-400"}`}>
              {isAdmin ? "Administrator" : "Worker"}
            </p>
          </div>
        </div>

        {/* Primary Nav */}
        <div className="space-y-2">
          {primaryMenus.map((menu) => (
            <Link
              key={menu.path}
              to={menu.path}
              onClick={() => onClose && onClose()}
              className={`w-full flex items-center gap-3 p-4 rounded-2xl transition font-semibold ${
                isActive(menu.path)
                  ? "bg-orange-500 text-black"
                  : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
              }`}
            >
              {menu.icon}
              {menu.name}
            </Link>
          ))}
        </div>



        {/* Admin-only shift controls */}
        {isAdmin && (
          <>
            <div className="border-t border-zinc-800 my-5"></div>
            <p className="text-xs text-zinc-600 font-bold uppercase tracking-widest mb-3 px-1">Shift Controls</p>
            <div className="space-y-2">
              {shiftMenus.map((menu) => (
                <Link
                  key={menu.path}
                  to={menu.path}
                  onClick={() => onClose && onClose()}
                  className={`w-full flex items-center gap-3 p-4 rounded-2xl transition font-semibold ${
                    isActive(menu.path)
                      ? "bg-orange-500 text-black"
                      : "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                  }`}
                >
                  {menu.icon}
                  {menu.name}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Bottom: Shift Status + Logout */}
      <div className="space-y-3">
        <div className={`p-4 rounded-2xl border transition ${
          isSalesActive
            ? "bg-green-500/5 border-green-500/20"
            : "bg-red-500/5 border-red-500/20"
        }`}>
          <div className="flex items-center gap-2 mb-1">
            {isSalesActive ? (
              <SunMedium size={15} className="text-green-400" />
            ) : (
              <MoonStar size={15} className="text-red-400" />
            )}
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider">
              Shift Status
            </p>
          </div>
          <h2 className={`text-lg font-extrabold ${isSalesActive ? "text-green-400" : "text-red-400"}`}>
            {isSalesActive ? "Sales Open" : "Sales Closed"}
          </h2>
          <p className="text-zinc-600 text-[10px] mt-0.5">
            {isSalesActive ? "POS register is active" : "Use End of Day to reopen"}
          </p>
        </div>

        {/* Install App Button — shows when PWA can be installed */}
        {installPrompt && !isInstalled && (
          <button
            onClick={handleInstallApp}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/25 hover:border-orange-500/50 transition font-bold text-sm animate-pulse"
          >
            <Download size={18} />
            Install App on Phone
          </button>
        )}
        {isInstalled && (
          <div className="w-full flex items-center gap-3 p-3 rounded-2xl bg-green-500/5 border border-green-500/20 text-green-400 text-xs font-bold">
            ✓ App Installed on this device
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-zinc-800/60 hover:bg-red-500/10 hover:text-red-400 text-zinc-500 border border-zinc-800 hover:border-red-500/20 transition font-semibold text-sm"
        >
          <LogOut size={18} />
          Sign Out
        </button>
      </div>

    </div>
  )
}

export default Navigation
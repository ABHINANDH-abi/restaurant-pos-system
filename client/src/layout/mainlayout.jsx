import { useState, useEffect } from "react"
import Navigation from "../components/navigation"
import { Menu, X } from "lucide-react"
import { useAuth } from "../context/AuthContext"
import api from "../api"

function MainLayout({ children }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { user, isAdmin } = useAuth()

  useEffect(() => {
    if (!user) return

    const getDeviceName = () => {
      const ua = navigator.userAgent
      if (/android/i.test(ua)) return "Android Waiter Mobile"
      if (/iphone|ipad/i.test(ua)) return "iOS Waiter Mobile"
      if (/windows/i.test(ua)) return "Admin Main Computer"
      if (/macintosh/i.test(ua)) return "Mac Computer"
      return "WiFi Waiter Mobile"
    }

    const sendHeartbeat = async () => {
      try {
        let devId = localStorage.getItem("pd_device_id")
        if (!devId) {
          devId = `dev_${Math.random().toString(36).substring(2, 11)}`
          localStorage.setItem("pd_device_id", devId)
        }
        await api.post("/devices/heartbeat", {
          deviceId: devId,
          deviceName: getDeviceName(),
          waiterName: user.name || "Guest User",
          email: user.email || "",
          role: isAdmin ? "Admin" : "Worker",
        })
      } catch (err) {
        console.error("Heartbeat send failure:", err)
      }
    }

    sendHeartbeat()
    const timer = setInterval(sendHeartbeat, 15000)
    return () => clearInterval(timer)
  }, [user, isAdmin])

  return (
    <div className="flex min-h-[100dvh] bg-zinc-950 text-white relative">
      
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-zinc-900 border-b border-zinc-800 flex items-center px-4 z-40 justify-between shadow-md">
        <div className="flex items-center gap-3">
          <img src="/logo.jpg" alt="Logo" className="w-9 h-9 rounded-lg border border-zinc-700" />
          <h1 className="text-lg font-black tracking-wide text-white leading-none">
            Persian <span className="text-orange-500">Qureshi Mandi</span>
          </h1>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
          className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-white transition"
        >
          {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Sidebar Navigation */}
      <div className={`fixed inset-y-0 left-0 z-50 transform ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0 transition-transform duration-300 ease-in-out`}>
        <Navigation onClose={() => setIsMobileMenuOpen(false)} />
      </div>

      {/* Overlay for mobile */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-sm" 
          onClick={() => setIsMobileMenuOpen(false)}
        ></div>
      )}

      <div className="flex-1 p-4 md:p-6 overflow-auto mt-16 md:mt-0 w-full h-[calc(100dvh-4rem)] md:h-[100dvh]">
        {children}
      </div>

    </div>
  )
}

export default MainLayout
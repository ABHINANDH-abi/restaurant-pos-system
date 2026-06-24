import { useState, useEffect } from "react"
import { Wifi, Server, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react"

/**
 * ServerSetup.jsx
 * Shown when the app is running in APK/Capacitor mode and no server IP is saved.
 * The user types the IP of the admin PC running the POS server.
 */

export default function ServerSetup({ onDone }) {
  const [ip, setIp] = useState(localStorage.getItem("pd_server_ip") || "192.168.1.")
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null)

  const testAndSave = async () => {
    const trimmed = ip.trim()
    if (!trimmed) return
    setTesting(true)
    setResult(null)
    try {
      const res = await fetch(`http://${trimmed}:5000/health`, { signal: AbortSignal.timeout(5000) })
      if (res.ok) {
        localStorage.setItem("pd_server_ip", trimmed)
        setResult({ ok: true, msg: "Connected! Taking you to the app..." })
        setTimeout(() => onDone(), 1200)
      } else {
        setResult({ ok: false, msg: `Server responded with error ${res.status}. Check IP.` })
      }
    } catch (e) {
      setResult({ ok: false, msg: "Cannot reach server. Make sure you're on the same WiFi as the restaurant PC." })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Logo */}
      <img src="/logo.jpg" alt="PQM" className="w-20 h-20 rounded-2xl object-cover border border-zinc-700 shadow-xl mb-6" />
      
      <h1 className="text-2xl font-black text-white text-center mb-1">
        Persian <span className="text-orange-400">Qureshi Mandi</span>
      </h1>
      <p className="text-zinc-500 text-sm text-center mb-10">Point of Sale System</p>

      <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center">
            <Server size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Connect to Server</h2>
            <p className="text-xs text-zinc-500">Enter the admin PC's WiFi IP address</p>
          </div>
        </div>

        <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-2">
          Server IP Address
        </label>
        <input
          type="text"
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && testAndSave()}
          className="w-full bg-zinc-950 border border-zinc-700 focus:border-orange-500 outline-none px-4 py-3.5 rounded-xl text-white font-mono text-lg text-center tracking-widest mb-4 transition"
          placeholder="192.168.1.5"
          inputMode="decimal"
          autoComplete="off"
        />

        <p className="text-[11px] text-zinc-500 text-center mb-5 leading-relaxed">
          <Wifi size={11} className="inline mr-1" />
          Both this phone and the restaurant PC must be on the <strong className="text-zinc-300">same WiFi</strong>
        </p>

        {result && (
          <div className={`flex items-start gap-2 p-3 rounded-xl text-xs font-semibold mb-4 ${
            result.ok
              ? "bg-green-500/10 text-green-400 border border-green-500/20"
              : "bg-red-500/10 text-red-400 border border-red-500/20"
          }`}>
            {result.ok ? <CheckCircle size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
            {result.msg}
          </div>
        )}

        <button
          onClick={testAndSave}
          disabled={testing || !ip.trim()}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold py-4 rounded-xl transition flex items-center justify-center gap-2 text-sm"
        >
          {testing ? (
            <><span className="animate-spin">⏳</span> Connecting...</>
          ) : (
            <><ArrowRight size={18} /> Connect & Open POS</>
          )}
        </button>
      </div>

      <p className="text-zinc-700 text-[10px] text-center mt-8 max-w-xs leading-relaxed">
        To find the server IP: on the admin PC, open Command Prompt and type <code className="text-zinc-500">ipconfig</code> — look for IPv4 Address
      </p>
    </div>
  )
}

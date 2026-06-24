import { useState } from "react"
import MainLayout from "../layout/mainlayout"
import { useAuth } from "../context/AuthContext"
import api from "../api"
import { MessageSquare, Send, CheckCircle, AlertCircle, ChevronLeft } from "lucide-react"
import { useNavigate } from "react-router-dom"

export default function HelpDesk() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [problemDescription, setProblemDescription] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!problemDescription.trim()) return

    setIsSubmitting(true)
    setError("")

    try {
      const storeName = localStorage.getItem("pd_store") || "Persian Qureshi Mandi - Kochi (HQ)"
      const res = await api.post("/dashboard/help-desk", {
        problemDescription: problemDescription.trim(),
        adminUser: user?.name || "Admin",
        storeName: storeName
      })

      if (res.data.success) {
        setIsSent(true)
        setProblemDescription("")
      }
    } catch (err) {
      console.error("Error submitting support ticket:", err)
      setError(err.response?.data?.message || "Failed to log problem on the server. Please check your connection.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto">
        {/* Back navigation */}
        <button
          onClick={() => navigate("/backoffice")}
          className="text-xs font-bold text-orange-400 hover:text-orange-300 transition flex items-center gap-1 mb-4"
        >
          <ChevronLeft size={14} /> Back to Backoffice
        </button>

        {/* Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            Help Desk Support
          </h1>
          <p className="text-zinc-400 mt-1">Submit technical problems directly to the Super Admin support bot.</p>
        </div>

        {/* Form Container */}
        <div className="bg-zinc-900/40 border border-zinc-800 p-8 rounded-3xl shadow-xl backdrop-blur relative">
          {isSent && (
            <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-5 rounded-2xl flex items-start gap-3">
              <CheckCircle className="shrink-0 mt-0.5" size={18} />
              <div>
                <h4 className="font-extrabold text-sm uppercase tracking-wide">Support Email Dispatched Successfully</h4>
                <p className="text-xs mt-1 text-zinc-300 leading-relaxed">
                  The technical issue has been logged on the server. The automated support bot has sent a detailed notification email containing your system details directly to the Super Admin's support inbox in the background.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl flex items-start gap-2.5 text-xs font-semibold">
              <AlertCircle className="shrink-0 mt-0.5" size={15} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                <MessageSquare size={14} className="text-orange-500" />
                Describe the problem or bug
              </label>
              <textarea
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
                placeholder="Describe your issue in detail (e.g. Printer is not responding, database sync failed, billing calculation mismatch...)"
                required
                rows={6}
                className="w-full bg-zinc-950 border border-zinc-850 text-white p-4 rounded-2xl outline-none focus:border-orange-500 transition-all text-xs font-semibold placeholder:text-zinc-600 leading-relaxed"
              />
            </div>

            <div className="bg-zinc-950/60 border border-zinc-850 p-4 rounded-2xl text-[11px] text-zinc-500 space-y-1.5 leading-relaxed">
              <p className="font-extrabold text-zinc-400 uppercase tracking-wide">⚠️ System Context Sent to Support:</p>
              <ul className="list-disc pl-4 space-y-0.5 font-medium">
                <li>Active Store Location: <strong className="text-zinc-300">{localStorage.getItem("pd_store") || "Kochi (HQ)"}</strong></li>
                <li>Reporting User Profile: <strong className="text-zinc-300">{user?.name} ({user?.role})</strong></li>
                <li>Device Platform Info: <strong className="text-zinc-300">{navigator.userAgent.slice(0, 75)}...</strong></li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !problemDescription.trim()}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:hover:bg-orange-500 text-black font-black py-4 rounded-2xl transition shadow-lg shadow-orange-500/10 text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Send size={13} />
              {isSubmitting ? "Logging Issue..." : "Send to Super Admin"}
            </button>
          </form>
        </div>
      </div>
    </MainLayout>
  )
}

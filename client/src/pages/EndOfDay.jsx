import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import MainLayout from "../layout/mainlayout"
import api from "../api"
import {
  TrendingUp,
  CreditCard,
  Smartphone,
  Wallet,
  ShoppingBag,
  Package,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Archive,
  Download,
  Mail,
} from "lucide-react"

function EndOfDay() {
  const [report, setReport] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isClosing, setIsClosing] = useState(false)
  const [isClosed, setIsClosed] = useState(false)
  const [shiftActive, setShiftActive] = useState(true)
  const [isArchiving, setIsArchiving] = useState(false)
  const [isEmailing, setIsEmailing] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    fetchReport()
    fetchShiftStatus()
  }, [])

  const handleEmailReport = async () => {
    setIsEmailing(true)
    try {
      const res = await api.post("/dashboard/email-eod-report")
      if (res.data.success) {
        alert("EOD Sales Report has been emailed successfully to: " + res.data.targetEmail)
      }
    } catch (err) {
      console.error("Error emailing EOD report:", err)
      alert(err.response?.data?.message || "Failed to email sales report. Please make sure SMTP is configured correctly.")
    } finally {
      setIsEmailing(false)
    }
  }

  const fetchShiftStatus = async () => {
    try {
      const res = await api.get("/dashboard/shift-status")
      setShiftActive(res.data.isSalesActive)
      setIsClosed(!res.data.isSalesActive)
    } catch (err) {
      console.error("Error fetching shift status:", err)
    }
  }

  const fetchReport = async () => {
    setIsLoading(true)
    try {
      const res = await api.get("/dashboard/eod-report")
      if (res.data.success) setReport(res.data.report)
    } catch (err) {
      console.error("Error fetching EOD report:", err)
    } finally {
      setIsLoading(false)
    }
  }



  const handleCloseShift = async () => {
    if (!confirm("Are you sure you want to STOP SALES and close today's shift? No new orders will be accepted.")) return
    setIsClosing(true)
    try {
      await api.post("/dashboard/close-shift")
      setIsClosed(true)
      setShiftActive(false)
      fetchReport()
    } catch (err) {
      console.error("Error closing shift:", err)
      alert("Failed to close shift. Please try again.")
    } finally {
      setIsClosing(false)
    }
  }

  const handleReopenShift = async () => {
    try {
      await api.post("/dashboard/open-shift")
      setIsClosed(false)
      setShiftActive(true)
    } catch (err) {
      console.error("Error reopening shift:", err)
    }
  }

  const handleArchiveAndReset = async () => {
    if (!confirm("WARNING: This will archive all current active bills, CLEAR the active transaction tables, and reset the register for a new day. Are you sure you want to proceed?")) return
    setIsArchiving(true)
    try {
      const res = await api.post("/dashboard/archive-and-reset")
      if (res.data.success) {
        alert("Success: " + res.data.message)
        fetchReport()
        navigate("/")
      }
    } catch (err) {
      console.error("Error archiving and resetting:", err)
      alert("Failed to archive and reset daily sales.")
    } finally {
      setIsArchiving(false)
    }
  }

  return (
    <MainLayout>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            End of Day Report
          </h1>
          <p className="text-zinc-400 mt-1">Daily shift summary, revenue breakdown & item performance</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchReport}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold border border-zinc-700 transition flex items-center gap-2"
          >
            <BarChart3 size={15} />
            Refresh Report
          </button>

          <button
            onClick={handleEmailReport}
            disabled={isEmailing || !report}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold border border-zinc-700 transition flex items-center gap-2 disabled:opacity-50"
            title="Email this daily sales report"
          >
            <Mail size={15} className={isEmailing ? "animate-pulse text-orange-400" : ""} />
            {isEmailing ? "Emailing..." : "Email Report"}
          </button>

          {shiftActive ? (
            <button
              onClick={handleCloseShift}
              disabled={isClosing}
              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-5 py-2.5 rounded-xl text-sm font-extrabold transition flex items-center gap-2 disabled:opacity-50"
            >
              <AlertTriangle size={15} />
              {isClosing ? "Closing shift..." : "Stop Sales & Close Shift"}
            </button>
          ) : (
            <button
              onClick={handleReopenShift}
              className="bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/30 px-5 py-2.5 rounded-xl text-sm font-extrabold transition flex items-center gap-2"
            >
              <CheckCircle2 size={15} />
              Reopen Shift
            </button>
          )}
        </div>
      </div>

      {/* Shift Status Banner */}
      {isClosed && (
        <div className="mb-6 bg-red-500/5 border border-red-500/20 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
            <div>
              <p className="font-bold text-red-400">POS Shift Closed — Sales are currently STOPPED</p>
              <p className="text-xs text-zinc-500 mt-0.5">Prepare the register for the next day by archiving current sales below.</p>
            </div>
          </div>
          <button
            onClick={handleArchiveAndReset}
            disabled={isArchiving}
            className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold px-5 py-2 rounded-xl text-xs transition shadow-lg shadow-orange-500/10"
          >
            {isArchiving ? "Archiving..." : "Archive & Start New Day"}
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="h-[35vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-sm">Compiling shift data...</p>
          </div>
        </div>
      ) : report ? (
        <div className="space-y-6">
          {/* Summary Cards Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5">
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Total Revenue</span>
                <TrendingUp size={16} className="text-orange-400" />
              </div>
              <p className="text-3xl font-black text-white">₹{report.totalRevenue.toFixed(2)}</p>
              <p className="text-xs text-zinc-500 mt-1">{report.date}</p>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5">
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Total Orders</span>
                <ShoppingBag size={16} className="text-blue-400" />
              </div>
              <p className="text-3xl font-black text-white">{report.totalOrders}</p>
              <p className="text-xs text-zinc-500 mt-1">Recorded today</p>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5">
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Avg. Order Value</span>
                <Package size={16} className="text-purple-400" />
              </div>
              <p className="text-3xl font-black text-white">
                ₹{report.totalOrders > 0 ? (report.totalRevenue / report.totalOrders).toFixed(0) : 0}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Per transaction</p>
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5">
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Completed Orders</span>
                <CheckCircle2 size={16} className="text-green-400" />
              </div>
              <p className="text-3xl font-black text-white">{report.statusBreakdown.completed}</p>
              <p className="text-xs text-zinc-500 mt-1">Fully settled</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Method Breakdown */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6">
              <h2 className="text-lg font-bold mb-5 text-white flex items-center gap-2">
                <CreditCard size={18} className="text-orange-400" />
                Payment Method Split
              </h2>
              <div className="space-y-4">
                {[
                  { label: "Cash", amount: report.cashSales, icon: <Wallet size={16} />, color: "bg-green-500" },
                  { label: "UPI", amount: report.upiSales, icon: <Smartphone size={16} />, color: "bg-blue-500" },
                  { label: "Card", amount: report.cardSales, icon: <CreditCard size={16} />, color: "bg-purple-500" },
                ].map(({ label, amount, icon, color }) => {
                  const pct = report.totalRevenue > 0 ? ((amount / report.totalRevenue) * 100).toFixed(1) : 0
                  return (
                    <div key={label}>
                      <div className="flex justify-between items-center mb-1.5 text-sm">
                        <span className="flex items-center gap-2 text-zinc-300 font-semibold">
                          <span className="text-zinc-400">{icon}</span>
                          {label}
                        </span>
                        <div className="text-right">
                          <span className="font-black text-white">₹{amount.toFixed(2)}</span>
                          <span className="text-zinc-500 text-xs ml-2">({pct}%)</span>
                        </div>
                      </div>
                      <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${color} rounded-full transition-all duration-700`}
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Order Status Breakdown */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6">
              <h2 className="text-lg font-bold mb-5 text-white flex items-center gap-2">
                <BarChart3 size={18} className="text-orange-400" />
                Order Status Summary
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Pending", val: report.statusBreakdown.pending, color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/25" },
                  { label: "Preparing", val: report.statusBreakdown.preparing, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/25" },
                  { label: "Served", val: report.statusBreakdown.served, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/25" },
                  { label: "Completed", val: report.statusBreakdown.completed, color: "text-green-400", bg: "bg-green-500/10 border-green-500/25" },
                ].map(({ label, val, color, bg }) => (
                  <div key={label} className={`border ${bg} rounded-xl p-4 flex flex-col items-center justify-center`}>
                    <span className={`text-3xl font-black ${color}`}>{val}</span>
                    <span className="text-xs text-zinc-500 mt-1 font-semibold uppercase tracking-wider">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Item Sales Performance Table */}
          {report.itemsSalesList.length > 0 && (
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6">
              <h2 className="text-lg font-bold mb-5 text-white flex items-center gap-2">
                <Package size={18} className="text-orange-400" />
                Item Sales Performance
              </h2>
              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-left min-w-[600px]">
                  <thead className="bg-zinc-900 border-b border-zinc-800">
                    <tr>
                      <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Rank</th>
                      <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Item Name</th>
                      <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Category</th>
                      <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-center">Qty Sold</th>
                      <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {report.itemsSalesList.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-zinc-800/30 transition">
                        <td className="p-4">
                          <span className={`text-sm font-black ${idx === 0 ? "text-yellow-400" : idx === 1 ? "text-zinc-300" : idx === 2 ? "text-amber-600" : "text-zinc-500"}`}>
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-white">{item.name}</td>
                        <td className="p-4">
                          <span className="text-xs px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded font-medium">{item.category}</span>
                        </td>
                        <td className="p-4 text-center">
                          <span className="font-black text-white text-lg">{item.quantity}</span>
                          <span className="text-zinc-500 text-xs ml-1">pcs</span>
                        </td>
                        <td className="p-4 text-right font-black text-white">₹{item.revenue.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="h-[35vh] flex items-center justify-center text-zinc-500">
          <p>No report data available. Place some orders first!</p>
        </div>
      )}


    </MainLayout>
  )
}

export default EndOfDay


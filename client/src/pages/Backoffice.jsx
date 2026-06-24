import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import MainLayout from "../layout/mainlayout"
import {
  BarChart3, Receipt, Sliders, Users, Printer, Wifi, Laptop,
  ChevronLeft, RotateCw, CheckCircle, AlertTriangle, LifeBuoy,
  Plus, Trash2, Signal, SignalZero, MonitorSmartphone, Smartphone
} from "lucide-react"
import api from "../api"

// Helper: load KOT printers list from localStorage
function loadKOTPrinters() {
  try {
    const saved = localStorage.getItem("pd_kot_printers")
    if (saved) return JSON.parse(saved)
  } catch {}
  // Migrate old single-printer config if exists
  const oldIp = localStorage.getItem("pd_kot_ip")
  const oldPort = localStorage.getItem("pd_kot_port")
  if (oldIp) {
    return [{ id: "kot_1", name: "Kitchen KOT Printer", ip: oldIp, port: oldPort || "9100" }]
  }
  return [{ id: "kot_1", name: "Kitchen KOT Printer", ip: "192.168.1.150", port: "9100" }]
}

function saveKOTPrinters(list) {
  localStorage.setItem("pd_kot_printers", JSON.stringify(list))
}

function timeSince(dateStr) {
  const secs = Math.floor((new Date() - new Date(dateStr)) / 1000)
  if (secs < 60) return `${secs}s ago`
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  return `${Math.floor(secs / 3600)}h ago`
}

function Backoffice() {
  const navigate = useNavigate()
  const [activeView, setActiveView] = useState("menu")
  const [devTab, setDevTab] = useState("printers") // "printers" | "devices"

  // Bill Receipt Printer
  const [receiptPrinter, setReceiptPrinter] = useState(
    localStorage.getItem("pd_receipt_printer") || "System Default (USB)"
  )

  // KOT Printers list
  const [kotPrinters, setKotPrinters] = useState(loadKOTPrinters)

  // Add Printer form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newPrinter, setNewPrinter] = useState({ name: "", ip: "", port: "9100" })

  // Waiter Devices List
  const [devices, setDevices] = useState([])
  const [isLoadingDevices, setIsLoadingDevices] = useState(false)

  // Test/save feedback per printer (keyed by printer id)
  const [testResults, setTestResults] = useState({})
  const [globalMsg, setGlobalMsg] = useState({ type: "", message: "" })

  useEffect(() => {
    if (activeView === "devices") {
      fetchDevices()
      const timer = setInterval(fetchDevices, 5000)
      return () => clearInterval(timer)
    }
  }, [activeView])

  const fetchDevices = async () => {
    setIsLoadingDevices(true)
    try {
      const response = await api.get("/devices")
      if (response.data.success) setDevices(response.data.devices)
    } catch (err) {
      console.error("Error fetching waiter devices:", err)
    } finally {
      setIsLoadingDevices(false)
    }
  }

  const handleSaveReceiptPrinter = (e) => {
    e.preventDefault()
    localStorage.setItem("pd_receipt_printer", receiptPrinter)
    setGlobalMsg({ type: "success", message: "Bill receipt printer saved!" })
    setTimeout(() => setGlobalMsg({ type: "", message: "" }), 3000)
  }

  const handleSaveKOTPrinters = () => {
    saveKOTPrinters(kotPrinters)
    setGlobalMsg({ type: "success", message: `${kotPrinters.length} KOT printer(s) saved successfully!` })
    setTimeout(() => setGlobalMsg({ type: "", message: "" }), 3000)
  }

  const handleAddPrinter = () => {
    if (!newPrinter.name.trim() || !newPrinter.ip.trim()) return
    const id = `kot_${Date.now()}`
    const updated = [...kotPrinters, { id, ...newPrinter }]
    setKotPrinters(updated)
    saveKOTPrinters(updated)
    setNewPrinter({ name: "", ip: "", port: "9100" })
    setShowAddForm(false)
    setGlobalMsg({ type: "success", message: `Printer "${newPrinter.name}" added!` })
    setTimeout(() => setGlobalMsg({ type: "", message: "" }), 3000)
  }

  const handleRemovePrinter = (id) => {
    const updated = kotPrinters.filter(p => p.id !== id)
    setKotPrinters(updated)
    saveKOTPrinters(updated)
  }

  const handleUpdatePrinter = (id, field, val) => {
    setKotPrinters(prev => prev.map(p => p.id === id ? { ...p, [field]: val } : p))
  }

  const handleTestPrinter = async (printer) => {
    setTestResults(prev => ({ ...prev, [printer.id]: { type: "pinging", message: `Sending test to ${printer.ip}:${printer.port}...` } }))
    try {
      const res = await api.post("/print/kot-test", { kotIp: printer.ip, kotPort: printer.port })
      setTestResults(prev => ({
        ...prev,
        [printer.id]: res.data.success
          ? { type: "success", message: `âœ… ${res.data.message}` }
          : { type: "error", message: `âš ï¸ ${res.data.message}` }
      }))
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Unknown error"
      setTestResults(prev => ({ ...prev, [printer.id]: { type: "error", message: `âš ï¸ ${msg}` } }))
    }
  }

  const getDeviceIcon = (dev) => {
    const ua = (dev.userAgent || "").toLowerCase()
    if (/android|iphone|ipad|mobile/i.test(ua)) return <Smartphone size={16} />
    return <MonitorSmartphone size={16} />
  }

  const getRoleColor = (role) => {
    if (role === "Admin") return "text-orange-400 bg-orange-500/10 border-orange-500/30"
    return "text-blue-400 bg-blue-500/10 border-blue-500/30"
  }

  return (
    <MainLayout>
      {activeView === "menu" ? (
        <>
          <div className="mb-8">
            <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent flex items-center gap-2.5">
              <Sliders size={32} className="text-orange-500" />
              Backoffice & Management
            </h1>
            <p className="text-zinc-400 mt-1 font-medium">Manage POS sales reports, transaction audits, employee accounts, and reprint invoices</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl">
            {/* CARD 1: Sales Reports */}
            <button
              onClick={() => navigate("/sales-reports")}
              className="group text-left bg-zinc-900/50 hover:bg-orange-500/10 border border-zinc-800 hover:border-orange-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col justify-between h-56 shadow-lg shadow-black/10 relative overflow-hidden"
            >
              <div>
                <div className="w-12 h-12 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <BarChart3 size={24} />
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-orange-400 transition-colors">
                  Sales Reports & Graphs
                </h2>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  View sales reports grouped by month or custom date ranges. Inspect tax splits (CGST/SGST), customer/cashier filters, and category graphs.
                </p>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest text-orange-500 group-hover:translate-x-1.5 transition-transform flex items-center gap-1.5 mt-4">
                View Analytics Reports âžœ
              </span>
            </button>

            {/* CARD 2: Previous Bills Store */}
            <button
              onClick={() => navigate("/previous-bills")}
              className="group text-left bg-zinc-900/50 hover:bg-orange-500/10 border border-zinc-800 hover:border-orange-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col justify-between h-56 shadow-lg shadow-black/10 relative overflow-hidden"
            >
              <div>
                <div className="w-12 h-12 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Receipt size={24} />
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-orange-400 transition-colors">
                  Previous Bills Store
                </h2>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  Search, delete, and audit any historical POS bills. Retrieve, review items, and reprint invoices for dine-in or takeaway customer transactions.
                </p>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest text-orange-500 group-hover:translate-x-1.5 transition-transform flex items-center gap-1.5 mt-4">
                Search Invoices âžœ
              </span>
            </button>

            {/* CARD 3: Employee Management */}
            <button
              onClick={() => navigate("/employees")}
              className="group text-left bg-zinc-900/50 hover:bg-orange-500/10 border border-zinc-800 hover:border-orange-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col justify-between h-56 shadow-lg shadow-black/10 relative overflow-hidden"
            >
              <div>
                <div className="w-12 h-12 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Users size={24} />
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-orange-400 transition-colors">
                  Employee Management
                </h2>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  Register, manage, and remove cashier/worker staff accounts. Set custom usernames and passwords used by staff to access POS operations.
                </p>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest text-orange-500 group-hover:translate-x-1.5 transition-transform flex items-center gap-1.5 mt-4">
                Manage Employees âžœ
              </span>
            </button>

            {/* CARD 4: Printers & WiFi Devices */}
            <button
              onClick={() => setActiveView("devices")}
              className="group text-left bg-zinc-900/50 hover:bg-orange-500/10 border border-zinc-800 hover:border-orange-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col justify-between h-56 shadow-lg shadow-black/10 relative overflow-hidden"
            >
              <div>
                <div className="w-12 h-12 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Printer size={24} />
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-orange-400 transition-colors">
                  Printers & WiFi Devices
                </h2>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  Add and configure USB and WiFi thermal printers. Monitor active staff devices showing who is logged in on each device.
                </p>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest text-orange-500 group-hover:translate-x-1.5 transition-transform flex items-center gap-1.5 mt-4">
                Manage Printers âžœ
              </span>
            </button>

            {/* CARD 5: Help Desk */}
            <button
              onClick={() => navigate("/help-desk")}
              className="group text-left bg-zinc-900/50 hover:bg-orange-500/10 border border-zinc-800 hover:border-orange-500/40 p-6 rounded-2xl transition-all duration-300 flex flex-col justify-between h-56 shadow-lg shadow-black/10 relative overflow-hidden"
            >
              <div>
                <div className="w-12 h-12 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <LifeBuoy size={24} />
                </div>
                <h2 className="text-xl font-bold text-white group-hover:text-orange-400 transition-colors">
                  Help Desk Support
                </h2>
                <p className="text-zinc-400 text-xs mt-2 leading-relaxed">
                  Submit software issues, hardware glitches, or billing errors directly to the Super Admin support channel via automated email notifications.
                </p>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest text-orange-500 group-hover:translate-x-1.5 transition-transform flex items-center gap-1.5 mt-4">
                Submit Support Ticket âžœ
              </span>
            </button>
          </div>
        </>
      ) : (
        <>
          {/* PAGE HEADER */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <button
                onClick={() => setActiveView("menu")}
                className="text-xs font-bold text-orange-400 hover:text-orange-300 transition flex items-center gap-1 mb-2"
              >
                <ChevronLeft size={14} /> Back to Backoffice
              </button>
              <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent flex items-center gap-2.5">
                <Printer size={32} className="text-orange-500" />
                Printers & Devices
              </h1>
              <p className="text-zinc-400 mt-1 font-medium">Configure printers and monitor staff devices currently logged in</p>
            </div>
            <button
              onClick={fetchDevices}
              className="bg-zinc-900 border border-zinc-800 p-2.5 rounded-xl hover:bg-zinc-800 transition text-zinc-300"
              title="Refresh Devices"
            >
              <RotateCw size={16} className={isLoadingDevices ? "animate-spin text-orange-400" : ""} />
            </button>
          </div>

          {/* GLOBAL FEEDBACK */}
          {globalMsg.message && (
            <div className={`p-4 rounded-xl text-xs font-semibold mb-6 flex items-center gap-2 ${
              globalMsg.type === "success"
                ? "bg-green-500/10 border border-green-500/30 text-green-400"
                : "bg-red-500/10 border border-red-500/30 text-red-400"
            }`}>
              {globalMsg.type === "success" ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
              {globalMsg.message}
            </div>
          )}

          {/* TABS */}
          <div className="flex gap-1 mb-6 bg-zinc-900/60 p-1 rounded-xl border border-zinc-800 w-fit">
            <button
              onClick={() => setDevTab("printers")}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                devTab === "printers"
                  ? "bg-orange-500 text-black shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Printer size={13} className="inline mr-1.5" />
              Printers
            </button>
            <button
              onClick={() => { setDevTab("devices"); fetchDevices() }}
              className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                devTab === "devices"
                  ? "bg-orange-500 text-black shadow"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Wifi size={13} className="inline mr-1.5" />
              Staff Devices
              {devices.length > 0 && (
                <span className="ml-1.5 bg-green-500 text-black rounded-full px-1.5 py-0 text-[9px] font-black">{devices.length}</span>
              )}
            </button>
          </div>

          {/* â”€â”€â”€ TAB: PRINTERS â”€â”€â”€ */}
          {devTab === "printers" && (
            <div className="space-y-6">

              {/* BILL RECEIPT PRINTER */}
              <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6">
                <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                  <div className="w-8 h-8 bg-zinc-800 rounded-lg flex items-center justify-center">
                    <Printer size={16} className="text-orange-400" />
                  </div>
                  Bill Receipt Printer
                  <span className="ml-auto text-[10px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded">USB / Admin PC</span>
                </h2>
                <form onSubmit={handleSaveReceiptPrinter} className="flex gap-3 items-end">
                  <div className="flex-1">
                    <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1.5">
                      Printer Model Name
                    </label>
                    <input
                      type="text"
                      value={receiptPrinter}
                      onChange={(e) => setReceiptPrinter(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
                      placeholder="e.g. EPSON TM-T82III"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-5 py-3 rounded-xl text-xs transition shrink-0"
                  >
                    Save
                  </button>
                </form>
                <p className="text-[10px] text-zinc-500 mt-2 leading-relaxed">
                  â„¹ï¸ This printer must be set as the <strong className="text-zinc-300">Windows Default Printer</strong> on the admin PC.
                  Bills print via the browser's <code>window.print()</code>, which sends to the OS default printer automatically.
                </p>
              </div>

              {/* KOT PRINTERS */}
              <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <div className="w-8 h-8 bg-zinc-800 rounded-lg flex items-center justify-center">
                      <Wifi size={16} className="text-orange-400" />
                    </div>
                    Kitchen KOT Printers
                    <span className="ml-2 text-[10px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded">WiFi / TCP</span>
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveKOTPrinters}
                      className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold px-4 py-2 rounded-xl text-xs transition border border-zinc-700"
                    >
                      Save All
                    </button>
                    <button
                      onClick={() => setShowAddForm(true)}
                      className="bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-4 py-2 rounded-xl text-xs transition flex items-center gap-1.5"
                    >
                      <Plus size={13} /> Add Printer
                    </button>
                  </div>
                </div>

                {/* ADD PRINTER FORM */}
                {showAddForm && (
                  <div className="mb-5 p-4 bg-zinc-950 border border-orange-500/30 rounded-xl">
                    <p className="text-xs font-bold text-orange-400 mb-3">New KOT Printer</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-1">
                        <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">Printer Name</label>
                        <input
                          type="text"
                          value={newPrinter.name}
                          onChange={(e) => setNewPrinter(p => ({ ...p, name: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white"
                          placeholder="e.g. Main Kitchen"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">WiFi IP Address</label>
                        <input
                          type="text"
                          value={newPrinter.ip}
                          onChange={(e) => setNewPrinter(p => ({ ...p, ip: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white font-mono"
                          placeholder="192.168.1.150"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">Port</label>
                        <input
                          type="text"
                          value={newPrinter.port}
                          onChange={(e) => setNewPrinter(p => ({ ...p, port: e.target.value }))}
                          className="w-full bg-zinc-900 border border-zinc-700 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white text-center font-mono"
                          placeholder="9100"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={handleAddPrinter}
                        className="bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-5 py-2 rounded-lg text-xs transition"
                      >
                        Add Printer
                      </button>
                      <button
                        onClick={() => { setShowAddForm(false); setNewPrinter({ name: "", ip: "", port: "9100" }) }}
                        className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold px-5 py-2 rounded-lg text-xs transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* KOT PRINTER LIST */}
                <div className="space-y-3">
                  {kotPrinters.length === 0 && (
                    <div className="text-center py-8 text-zinc-500 text-xs font-bold">
                      No KOT printers configured. Click "Add Printer" to add one.
                    </div>
                  )}
                  {kotPrinters.map((printer, idx) => (
                    <div key={printer.id} className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                        <div className="sm:col-span-1">
                          <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">Printer Name</label>
                          <input
                            type="text"
                            value={printer.name}
                            onChange={(e) => handleUpdatePrinter(printer.id, "name", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">WiFi IP Address</label>
                          <input
                            type="text"
                            value={printer.ip}
                            onChange={(e) => handleUpdatePrinter(printer.id, "ip", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">Port</label>
                          <input
                            type="text"
                            value={printer.port}
                            onChange={(e) => handleUpdatePrinter(printer.id, "port", e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 px-3 py-2.5 rounded-lg outline-none focus:border-orange-500 text-xs font-semibold text-white text-center font-mono"
                          />
                        </div>
                      </div>

                      {/* Feedback for this printer */}
                      {testResults[printer.id]?.message && (
                        <div className={`text-[11px] font-semibold px-3 py-2 rounded-lg mb-3 ${
                          testResults[printer.id].type === "success"
                            ? "bg-green-500/10 text-green-400 border border-green-500/20"
                            : testResults[printer.id].type === "pinging"
                              ? "bg-orange-500/10 text-orange-300 border border-orange-500/20 animate-pulse"
                              : "bg-red-500/10 text-red-400 border border-red-500/20"
                        }`}>
                          {testResults[printer.id].message}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleTestPrinter(printer)}
                          className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-2 rounded-lg text-xs transition border border-zinc-700"
                        >
                          Test Print
                        </button>
                        <button
                          onClick={handleSaveKOTPrinters}
                          className="flex-1 bg-orange-500/90 hover:bg-orange-500 text-black font-extrabold py-2 rounded-lg text-xs transition"
                        >
                          Save
                        </button>
                        {kotPrinters.length > 1 && (
                          <button
                            onClick={() => handleRemovePrinter(printer.id)}
                            className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-bold py-2 px-3 rounded-lg text-xs transition"
                            title="Remove printer"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-zinc-500 mt-4 leading-relaxed">
                  â„¹ï¸ KOT printers must be connected to the <strong className="text-zinc-300">same WiFi router</strong> as the admin computer.
                  The POS server sends raw ESC/POS bytes over TCP to each printer's IP:Port (default 9100). Use "Test Print" to verify the connection.
                </p>
              </div>
            </div>
          )}

          {/* â”€â”€â”€ TAB: STAFF DEVICES â”€â”€â”€ */}
          {devTab === "devices" && (
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl overflow-hidden">
              <div className="flex justify-between items-center p-5 border-b border-zinc-800">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Wifi size={18} className="text-orange-500" />
                    Active Staff Devices
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Devices that have been active in the last 60 seconds</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase border ${
                  devices.length > 0
                    ? "bg-green-500/10 text-green-400 border-green-500/25"
                    : "bg-zinc-800 text-zinc-500 border-zinc-700"
                }`}>
                  {devices.length} Online
                </span>
              </div>

              {devices.length === 0 ? (
                <div className="p-16 text-center">
                  <SignalZero size={40} className="text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500 text-sm font-bold">No staff devices online</p>
                  <p className="text-zinc-600 text-xs mt-1">Devices appear here when a staff member is logged in and using the POS</p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800">
                  {devices.map((dev) => (
                    <div key={dev.deviceId} className="p-4 hover:bg-zinc-800/20 transition flex flex-col sm:flex-row sm:items-center gap-3">

                      {/* Device Icon & Name */}
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${
                          dev.role === "Admin"
                            ? "bg-orange-500/10 text-orange-400 border-orange-500/20"
                            : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                        }`}>
                          {getDeviceIcon(dev)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{dev.deviceName}</p>
                          <p className="text-[10px] text-zinc-500 font-mono truncate">{dev.deviceId}</p>
                        </div>
                      </div>

                      {/* Logged-in User */}
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider mb-0.5">Logged In As</p>
                        <p className="text-sm font-bold text-white truncate">{dev.waiterName}</p>
                        {dev.email && dev.email !== dev.waiterName && (
                          <p className="text-[11px] text-zinc-400 font-mono truncate">{dev.email}</p>
                        )}
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase border mt-1 ${getRoleColor(dev.role)}`}>
                          {dev.role}
                        </span>
                      </div>

                      {/* IP + Status */}
                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider mb-0.5">IP Address</p>
                        <p className="text-xs font-mono text-zinc-300">{dev.ip}</p>
                        <p className="text-[10px] text-zinc-600 mt-1">{timeSince(dev.lastActive)}</p>
                        <span className="inline-flex items-center gap-1 bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[10px] font-black uppercase mt-1">
                          <Signal size={10} /> Online
                        </span>
                      </div>

                    </div>
                  ))}
                </div>
              )}

              <div className="p-4 border-t border-zinc-800">
                <p className="text-[10px] text-zinc-600 leading-relaxed">
                  â„¹ï¸ Devices register automatically when a staff member logs in. Heartbeat is sent every 15 seconds. A device disappears from this list if it has been inactive for more than 60 seconds.
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </MainLayout>
  )
}

export default Backoffice


import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import MainLayout from "../layout/mainlayout"
import { Users, UserPlus, ShieldAlert, ChevronLeft, Trash2, Key } from "lucide-react"
import api from "../api"

function Employees() {
  const navigate = useNavigate()
  const [employees, setEmployees] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [activeTab, setActiveTab] = useState("accounts") // "accounts" or "performance"
  const [performanceData, setPerformanceData] = useState([])
  const [isLoadingPerf, setIsLoadingPerf] = useState(false)

  useEffect(() => {
    fetchEmployees()
    fetchPerformance()
  }, [])

  const fetchEmployees = async () => {
    setIsLoading(true)
    try {
      const response = await api.get("/auth/employees")
      if (response.data.success) {
        setEmployees(response.data.employees)
      }
    } catch (error) {
      console.error("Error fetching employees:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchPerformance = async () => {
    setIsLoadingPerf(true)
    try {
      const response = await api.get("/dashboard/employee-performance")
      if (response.data.success) {
        setPerformanceData(response.data.performance)
      }
    } catch (error) {
      console.error("Error fetching performance statistics:", error)
    } finally {
      setIsLoadingPerf(false)
    }
  }

  const handleAddEmployee = async (e) => {
    e.preventDefault()
    setErrorMsg("")
    setSuccessMsg("")

    if (!username.trim() || !password) {
      setErrorMsg("Both username and password are required.")
      return
    }

    try {
      const response = await api.post("/auth/employees", {
        username: username.trim(),
        password: password,
      })

      if (response.data.success) {
        setSuccessMsg(`Employee account "${username}" added successfully.`)
        setUsername("")
        setPassword("")
        fetchEmployees()
      }
    } catch (error) {
      console.error("Error creating employee:", error)
      setErrorMsg(error.response?.data?.message || "Failed to create employee account.")
    }
  }

  const handleDeleteEmployee = async (id, name) => {
    if (!confirm(`Are you sure you want to permanently delete the employee account "${name}"?`)) {
      return
    }

    setErrorMsg("")
    setSuccessMsg("")

    try {
      const response = await api.delete(`/auth/employees/${id}`)
      if (response.data.success) {
        setSuccessMsg(`Employee account "${name}" deleted.`)
        fetchEmployees()
      }
    } catch (error) {
      console.error("Error deleting employee:", error)
      setErrorMsg(error.response?.data?.message || "Failed to delete employee account.")
    }
  }

  return (
    <MainLayout>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
        <div>
          <button
            onClick={() => navigate("/backoffice")}
            className="text-xs font-bold text-orange-400 hover:text-orange-300 transition flex items-center gap-1 mb-2"
          >
            <ChevronLeft size={14} /> Back to Backoffice
          </button>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent flex items-center gap-2.5">
            <Users size={32} className="text-orange-500" />
            Employee Management
          </h1>
          <p className="text-zinc-400 mt-1 font-medium">Create and remove cashier & worker access accounts</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 px-4 py-2.5 rounded-xl text-xs font-bold text-zinc-400 flex items-center gap-2 self-start sm:self-center">
          <Key size={14} className="text-orange-500" />
          <span>{employees.length} cashier accounts</span>
        </div>
      </div>

      {/* View Tabs */}
      <div className="flex gap-2.5 mb-6 border-b border-zinc-850 pb-3">
        <button
          onClick={() => setActiveTab("accounts")}
          className={`px-5 py-3 rounded-xl text-xs font-bold border transition ${
            activeTab === "accounts"
              ? "bg-orange-500 text-black border-orange-400 font-extrabold"
              : "bg-zinc-900/40 text-zinc-400 border-zinc-850 hover:bg-zinc-800 hover:text-white"
          }`}
        >
          🔐 Cashier Accounts
        </button>
        <button
          onClick={() => {
            setActiveTab("performance")
            fetchPerformance()
          }}
          className={`px-5 py-3 rounded-xl text-xs font-bold border transition ${
            activeTab === "performance"
              ? "bg-orange-500 text-black border-orange-400 font-extrabold"
              : "bg-zinc-900/40 text-zinc-400 border-zinc-850 hover:bg-zinc-800 hover:text-white"
          }`}
        >
          📈 Staff Performance Analytics
        </button>
      </div>

      {activeTab === "accounts" ? (
        <>
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3.5 rounded-xl text-xs font-semibold mb-6 flex items-center gap-2">
              <ShieldAlert size={16} />
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="bg-green-500/10 border border-green-500/30 text-green-400 px-4 py-3.5 rounded-xl text-xs font-semibold mb-6 flex items-center gap-2">
              <span className="text-base">✓</span>
              {successMsg}
            </div>
          )}

          <div className="flex flex-col lg:grid lg:grid-cols-3 gap-6">
            {/* ADD EMPLOYEE FORM */}
            <div className="bg-zinc-900/40 p-6 rounded-2xl border border-zinc-800 flex flex-col h-fit">
              <h2 className="text-2xl font-bold mb-5 flex items-center gap-2">
                <UserPlus size={20} className="text-orange-500" />
                Add Employee
              </h2>

              <form onSubmit={handleAddEmployee} className="space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Username</label>
                  <input
                    type="text"
                    placeholder="e.g. cashier1"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white placeholder:text-zinc-650"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Password</label>
                  <input
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white placeholder:text-zinc-650"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-orange-500 hover:bg-orange-605 text-black font-extrabold py-3.5 rounded-xl text-xs transition shadow-lg shadow-orange-500/10 flex items-center justify-center gap-1.5 mt-2"
                >
                  <UserPlus size={14} />
                  Register Account
                </button>
              </form>
            </div>

            {/* EMPLOYEES LIST */}
            <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 overflow-hidden flex flex-col">
              <h2 className="text-xl font-bold text-white mb-4">Active Cashiers & Workers</h2>
              {isLoading ? (
                <div className="py-20 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-850">
                  <table className="w-full text-left text-xs min-w-[500px]">
                    <thead className="bg-zinc-900 border-b border-zinc-850">
                      <tr>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Username</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">System Role</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Date Added</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-850">
                      {employees.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="p-12 text-center text-zinc-555 text-xs font-bold uppercase tracking-wider">
                            No worker accounts registered. Added staff will appear here.
                          </td>
                        </tr>
                      ) : (
                        employees.map((emp) => (
                          <tr key={emp.id} className="hover:bg-zinc-800/20 transition">
                            <td className="p-4 flex items-center gap-3">
                              <div className="w-8 h-8 bg-zinc-850 rounded-full flex items-center justify-center text-zinc-400 font-bold border border-zinc-750">
                                {emp.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-bold text-white">{emp.name}</span>
                            </td>
                            <td className="p-4 text-center">
                              <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2.5 py-0.5 rounded text-[10px] font-black uppercase">
                                {emp.role}
                              </span>
                            </td>
                            <td className="p-4 text-zinc-400">
                              {emp.created_at ? new Date(emp.created_at).toLocaleDateString(undefined, {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              }) : "--"}
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                                className="bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white p-2 rounded-lg transition border border-red-500/20 ml-auto"
                                title="Delete Account"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6 max-w-7xl">
          {/* KPI Cards Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Total Sales Reps</p>
                <h3 className="text-2xl font-black text-white mt-1">{performanceData.length} Waiters</h3>
              </div>
              <div className="w-10 h-10 bg-orange-500/10 text-orange-400 rounded-xl flex items-center justify-center font-bold text-lg">
                👥
              </div>
            </div>

            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Top Performer</p>
                <h3 className="text-xl font-black text-orange-400 mt-1 truncate max-w-[200px]">
                  {performanceData.length > 0 
                    ? performanceData.reduce((prev, curr) => (parseFloat(prev.totalRevenue) > parseFloat(curr.totalRevenue)) ? prev : curr).username 
                    : "None"}
                </h3>
              </div>
              <div className="w-10 h-10 bg-yellow-500/10 text-yellow-400 rounded-xl flex items-center justify-center font-bold text-lg animate-pulse">
                🏆
              </div>
            </div>

            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Total Orders Spooled</p>
                <h3 className="text-2xl font-black text-white mt-1">
                  {performanceData.reduce((sum, item) => sum + item.ordersCount, 0)} Orders
                </h3>
              </div>
              <div className="w-10 h-10 bg-green-500/10 text-green-400 rounded-xl flex items-center justify-center font-bold text-lg">
                ⚡
              </div>
            </div>
          </div>

          {/* Performance Table */}
          <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6 overflow-hidden flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Staff Performance Audit</h2>
              <button 
                onClick={fetchPerformance}
                className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold px-3 py-1.5 rounded-xl border border-zinc-700 transition"
              >
                Refresh Data
              </button>
            </div>

            {isLoadingPerf ? (
              <div className="py-20 flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-zinc-850">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-zinc-900 border-b border-zinc-850">
                    <tr>
                      <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Employee Name</th>
                      <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Orders Taken</th>
                      <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Revenue Generated</th>
                      <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Avg Rating (Reviews)</th>
                      <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Hike Eligibility status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-850">
                    {performanceData.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="p-12 text-center text-zinc-555 text-xs font-bold uppercase tracking-wider">
                          No order transactions recorded for employee performance metrics yet.
                        </td>
                      </tr>
                    ) : (
                      performanceData.map((emp, idx) => {
                        // Hike Recommendation logic
                        let hikeStatus = "⚪ Maintain Standard";
                        let statusColor = "text-zinc-500 bg-zinc-500/10 border-zinc-500/20";
                        const avgRating = emp.avgRating;
                        
                        if (avgRating !== null) {
                          if (avgRating >= 4.5 && emp.ordersCount >= 10) {
                            hikeStatus = "🟢 Eligible for 15% Hike (High Performance)";
                            statusColor = "text-green-400 bg-green-500/10 border-green-500/25";
                          } else if (avgRating >= 4.0 && emp.ordersCount >= 5) {
                            hikeStatus = "🟡 Eligible for 10% Hike (Good Performance)";
                            statusColor = "text-yellow-400 bg-yellow-500/10 border-yellow-500/25";
                          } else if (avgRating < 4.0) {
                            hikeStatus = "🔴 Maintain Standard (Needs Improvement)";
                            statusColor = "text-red-400 bg-red-500/10 border-red-500/25";
                          }
                        } else {
                          hikeStatus = "⚪ Not Enough Data";
                        }

                        return (
                          <tr key={idx} className="hover:bg-zinc-800/20 transition animate-fade-in">
                            <td className="p-4 flex items-center gap-3">
                              <div className="w-8 h-8 bg-zinc-850 rounded-full flex items-center justify-center text-orange-400 font-bold border border-zinc-750">
                                {emp.username.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-bold text-white">{emp.username}</span>
                            </td>
                            <td className="p-4 text-center text-zinc-300 font-semibold">
                              {emp.ordersCount}
                            </td>
                            <td className="p-4 text-right text-zinc-300 font-black">
                              ₹{emp.totalRevenue.toLocaleString()}
                            </td>
                            <td className="p-4 text-center">
                              {avgRating !== null ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  <div className="flex text-yellow-500 text-sm">
                                    {"★".repeat(Math.round(avgRating))}
                                    {"☆".repeat(5 - Math.round(avgRating))}
                                  </div>
                                  <span className="text-[10px] text-zinc-400 font-bold">
                                    {avgRating} ({emp.ratingCount} reviews)
                                  </span>
                                </div>
                              ) : (
                                <span className="text-zinc-555 italic font-bold">No ratings</span>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              <span className={`inline-block border px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider ${statusColor}`}>
                                {hikeStatus}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default Employees

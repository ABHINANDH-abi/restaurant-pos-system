import { useState, useEffect } from "react"
import axios from "axios"
import MainLayout from "../layout/mainlayout"
import { Users, UserPlus, Phone, User, Award, ShieldAlert } from "lucide-react"
import api from "../api"

function Customers() {
  const [customers, setCustomers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState({ name: "", phone: "" })
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    fetchCustomers()
  }, [])

  const fetchCustomers = async () => {
    try {
      const response = await api.get("/customers")
      setCustomers(response.data)
    } catch (error) {
      console.error("Error fetching customers:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
    setErrorMsg("")
  }

  const handleSubmitCustomer = async (e) => {
    e.preventDefault()
    if (!formData.name || !formData.phone) {
      setErrorMsg("Both name and phone fields are required.")
      return
    }

    try {
      const response = await api.post("/customers", formData)
      if (response.data.success) {
        fetchCustomers()
        setShowModal(false)
        setFormData({ name: "", phone: "" })
      }
    } catch (error) {
      console.error("Error saving customer:", error)
      if (error.response && error.response.data && error.response.data.message) {
        setErrorMsg(error.response.data.message)
      } else {
        setErrorMsg("Server error. Failed to add customer.")
      }
    }
  }

  const getTierBadge = (visits, points) => {
    if (visits >= 10 || points >= 200) {
      return (
        <span className="bg-gradient-to-r from-orange-500 to-amber-500 text-black px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase">
          VIP Elite
        </span>
      )
    }
    if (visits >= 5 || points >= 100) {
      return (
        <span className="bg-zinc-800 text-amber-400 border border-amber-500/30 px-3.5 py-1 rounded-full text-xs font-bold uppercase">
          Gold Tier
        </span>
      )
    }
    return (
      <span className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-3.5 py-1 rounded-full text-xs font-medium uppercase">
        Silver Member
      </span>
    )
  }

  return (
    <MainLayout>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            Customers & Loyalty
          </h1>
          <p className="text-zinc-400 mt-1 font-medium">Track repeat visitors and manage reward tokens</p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="bg-orange-500 hover:bg-orange-650 transition px-6 py-3.5 rounded-xl font-bold text-sm text-black flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <UserPlus size={16} />
          Register Customer
        </button>
      </div>

      {isLoading ? (
        <div className="h-[60vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-sm">Synchronizing profiles...</p>
          </div>
        </div>
      ) : (
        <div className="bg-zinc-900/40 rounded-2xl border border-zinc-800 overflow-x-auto">
          <table className="w-full text-left min-w-[500px]">
            <thead className="bg-zinc-900 border-b border-zinc-800">
              <tr>
                <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Member</th>
                <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Mobile Number</th>
                <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-center">Visits</th>
                <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-center">Loyalty Balance</th>
                <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">Status Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-850">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-12 text-center text-zinc-500 text-sm font-semibold">
                    No registered loyalty customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-850/20 transition">
                    <td className="p-4 flex items-center gap-3">
                      <div className="w-9 h-9 bg-zinc-800 rounded-full flex items-center justify-center text-zinc-400 font-bold border border-zinc-700">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-white">{c.name}</span>
                    </td>
                    <td className="p-4 font-semibold text-zinc-350">{c.phone}</td>
                    <td className="p-4 text-center font-bold text-white">{c.total_visits || 0}</td>
                    <td className="p-4 text-center font-extrabold text-orange-400 flex items-center justify-center gap-1">
                      <Award size={14} />
                      <span>{c.loyalty_points || 0} pts</span>
                    </td>
                    <td className="p-4 text-right">{getTierBadge(c.total_visits || 0, c.loyalty_points || 0)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ADD CUSTOMER MODAL OVERLAY */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5">
            <div>
              <h3 className="text-2xl font-bold text-white">Add Customer</h3>
              <p className="text-zinc-400 text-xs mt-1">Register customer to start awarding purchase rewards.</p>
            </div>

            {errorMsg && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-xl text-xs flex items-center gap-2 font-medium">
                <ShieldAlert size={14} />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmitCustomer} className="space-y-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Full Name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="text"
                    name="name"
                    placeholder="Enter customer name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full bg-zinc-950 border border-zinc-850 text-white pl-10 pr-4 py-3 rounded-xl outline-none focus:border-orange-500 transition-all font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Mobile Phone</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-3.5 text-zinc-500" />
                  <input
                    type="text"
                    name="phone"
                    placeholder="Enter phone number"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full bg-zinc-950 border border-zinc-850 text-white pl-10 pr-4 py-3 rounded-xl outline-none focus:border-orange-500 transition-all font-semibold"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-3 rounded-xl text-sm font-bold text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-orange-500 hover:bg-orange-600 py-3 rounded-xl text-sm font-extrabold text-black transition shadow-lg shadow-orange-500/20"
                >
                  Register Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default Customers
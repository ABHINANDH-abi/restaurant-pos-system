import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import MainLayout from "../layout/mainlayout"
import { ClipboardList, Calendar, MapPin, CreditCard, ChevronRight } from "lucide-react"
import api from "../api"
import { useAuth } from "../context/AuthContext"
import { useSocket } from "../context/SocketContext"

function Orders() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const { socket } = useSocket()
  const [orders, setOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState(null)

  const fetchOrders = useCallback(async () => {
    try {
      const response = await api.get("/orders")
      setOrders(response.data)
    } catch (error) {
      console.error("Error fetching orders:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Socket.io real-time: re-fetch on any order change
  useEffect(() => {
    if (!socket) return
    const handleUpdate = () => fetchOrders()
    socket.on("order_update", handleUpdate)
    return () => socket.off("order_update", handleUpdate)
  }, [socket, fetchOrders])

  // Initial load + 30s safety fallback
  useEffect(() => {
    fetchOrders()
    const timer = setInterval(fetchOrders, 30000)
    return () => clearInterval(timer)
  }, [fetchOrders])

  const updateStatus = async (orderId, newStatus) => {
    try {
      const response = await api.patch(`/orders/${orderId}/status`, {
        status: newStatus,
      })
      if (response.data.success) {
        // Optimistically update status locally or just fetch
        fetchOrders()
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(prev => ({ ...prev, status: newStatus }))
        }
      }
    } catch (error) {
      console.error("Error updating order status:", error)
      alert("Failed to update status on PostgreSQL database.")
    }
  }

  const getStatusColor = (status) => {
    switch (status.toLowerCase()) {
      case "completed":
        return "bg-green-500/10 text-green-400 border border-green-500/25"
      case "served":
        return "bg-blue-500/10 text-blue-400 border border-blue-500/25"
      case "preparing":
        return "bg-orange-500/10 text-orange-400 border border-orange-500/25 animate-pulse"
      case "pending":
      default:
        return "bg-yellow-500/10 text-yellow-400 border border-yellow-500/25"
    }
  }

  return (
    <MainLayout>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            Order Management
          </h1>
          <p className="text-zinc-400 mt-1">Track payments, kitchen queues, and POS dispatch</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 flex items-center gap-2">
          <span className="w-2 h-2 bg-orange-500 rounded-full animate-ping"></span>
          Live Queue Monitor
        </div>
      </div>

      {/* Mobile Drawer Backdrop */}
      {selectedOrder && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSelectedOrder(null)}
        />
      )}

      {isLoading ? (
        <div className="h-[60vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-sm">Loading orders list...</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-3 gap-6 h-[calc(100vh-140px)]">
          {/* ORDERS TABLE LISTING */}
          <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 overflow-y-auto flex flex-col">
            <div className="overflow-x-auto rounded-xl border border-zinc-850">
              <table className="w-full text-left">
                <thead className="bg-zinc-900 border-b border-zinc-850">
                  <tr>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Bill ID</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Bill Items</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Type</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Table</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Status</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-850">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-12 text-center text-zinc-550 text-sm font-semibold">
                        No orders recorded yet. Open Tables to place one!
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className={`cursor-pointer transition hover:bg-zinc-850/30 ${
                          selectedOrder && selectedOrder.id === order.id ? "bg-orange-500/5 hover:bg-orange-500/10 border-l-2 border-l-orange-500" : ""
                        }`}
                      >
                        <td className="p-4 font-mono text-sm text-orange-400">#{order.bill_no || order.id}</td>
                        <td className="p-4">
                          <div className="font-semibold text-white truncate max-w-[200px]" title={order.items.map((i) => i.product_name).join(", ")}>
                            {order.items.map((i) => i.product_name).join(", ")}
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-0.5">
                            {order.items.reduce((sum, i) => sum + i.quantity, 0)} items ordered
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="text-xs px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded font-semibold">
                            {order.order_type}
                          </span>
                        </td>
                        <td className="p-4 font-bold text-zinc-350">{order.table_number || "--"}</td>
                        <td className="p-4">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${getStatusColor(order.status)}`}>
                            {order.status}
                          </span>
                        </td>
                        <td className="p-4 text-right font-black text-white">₹{order.total_amount}</td>
                      </tr>
                    ))
                  )}
                </tbody>

              </table>
            </div>
          </div>

          {/* ORDER DETAIL INSPECTOR PANEL */}
          <div className={`
            lg:relative lg:translate-y-0 lg:h-full lg:w-auto lg:bg-zinc-900 lg:border lg:border-zinc-800 lg:rounded-2xl lg:p-5 lg:flex lg:flex-col lg:shadow-none
            fixed inset-x-0 bottom-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-3xl p-5 flex flex-col max-h-[85vh] shadow-2xl shadow-black/80 transition-transform duration-300 ease-in-out overflow-y-auto
            ${selectedOrder ? 'translate-y-0' : 'translate-y-full lg:translate-y-0'}
          `}>
            {/* Mobile close button header */}
            <div className="lg:hidden flex justify-between items-center pb-3 border-b border-zinc-800 mb-4">
              <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Order Inspector</span>
              <button 
                onClick={() => setSelectedOrder(null)} 
                className="text-sm font-extrabold text-orange-400 hover:text-orange-300"
              >
                ✕ Close Drawer
              </button>
            </div>

            {selectedOrder ? (
              <div className="space-y-6 flex-1 flex flex-col">
                <div className="border-b border-zinc-800 pb-4">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-orange-400">Transaction details</span>
                  <h2 className="text-3xl font-black text-white mt-1">Invoice #{selectedOrder.bill_no || selectedOrder.id}</h2>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mt-2">
                    <Calendar size={13} />
                    <span>{new Date(selectedOrder.created_at).toLocaleString()}</span>
                  </div>
                </div>

                {/* Status Updater */}
                <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850">
                  <label className="text-xs text-zinc-400 block mb-3 font-semibold uppercase tracking-wider">Change Status Stage</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(isAdmin ? ["pending", "preparing", "served", "completed"] : ["pending", "preparing", "served"]).map((st) => (
                      <button
                        key={st}
                        onClick={() => updateStatus(selectedOrder.id, st)}
                        className={`py-2 text-[10px] uppercase font-bold rounded-xl border transition ${
                          selectedOrder.status.toLowerCase() === st
                            ? "bg-orange-500 text-black border-orange-400 font-extrabold"
                            : "bg-zinc-900 text-zinc-400 border-zinc-850 hover:bg-zinc-800"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Info Cards */}
                <div className="space-y-3">
                  <div className="bg-zinc-900/50 p-3.5 rounded-xl border border-zinc-850 flex items-center gap-3">
                    <div className="w-9 h-9 bg-zinc-800 rounded-lg flex items-center justify-center text-orange-400">
                      <MapPin size={18} />
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400 uppercase font-semibold">Service Spot</p>
                      <p className="text-sm font-bold text-white mt-0.5">
                        {selectedOrder.order_type} {selectedOrder.table_number ? `(Table ${selectedOrder.table_number})` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="bg-zinc-900/50 p-3.5 rounded-xl border border-zinc-850 flex items-center gap-3">
                    <div className="w-9 h-9 bg-zinc-800 rounded-lg flex items-center justify-center text-orange-400">
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-400 uppercase font-semibold">Payment Details</p>
                      <p className="text-sm font-bold text-white mt-0.5">
                        {selectedOrder.payment ? `${selectedOrder.payment.method} — ${selectedOrder.payment.status.toUpperCase()}` : "Not Processed"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Special Instructions Note */}
                {selectedOrder.notes && (
                  <div className="bg-orange-500/5 p-4 rounded-xl border border-orange-500/20 flex flex-col gap-1">
                    <p className="text-[10px] text-orange-400 font-bold uppercase tracking-wider">Special Instructions / Notes</p>
                    <p className="text-xs font-semibold text-white mt-0.5">{selectedOrder.notes}</p>
                  </div>
                )}

                {/* Items breakdown list */}
                <div className="flex-1 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Itemized Breakdown</h3>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {selectedOrder.items.map((item) => (
                      <div key={item.id} className="flex justify-between items-center text-sm py-1.5 border-b border-zinc-850">
                        <div>
                          <span className="font-semibold text-white">{item.product_name}</span>
                          <span className="text-xs text-zinc-500 ml-1.5 font-bold">x{item.quantity}</span>
                        </div>
                        <span className="font-bold text-zinc-350">₹{item.price * item.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Grand Total */}
                <div className="border-t border-zinc-800 pt-4 mt-auto space-y-4">
                  <div className="flex justify-between items-baseline text-white">
                    <span className="text-lg font-bold">Grand Total</span>
                    <span className="text-3xl font-black text-orange-400">₹{selectedOrder.total_amount}</span>
                  </div>

                  {/* Edit Button (Worker & Admin) */}
                  {selectedOrder.status.toLowerCase() !== "completed" && (
                    <button
                      onClick={() => navigate(`/billing?editOrderId=${selectedOrder.id}`)}
                      className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3.5 rounded-xl text-xs transition border border-zinc-700 flex items-center justify-center gap-1.5"
                    >
                      <ClipboardList size={14} />
                      Modify / Edit Order Items
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-10">
                <ClipboardList size={40} className="text-zinc-650 mb-3" />
                <p className="text-center text-sm">Select an invoice from the list to view its real-time kitchen details and payment logs.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default Orders
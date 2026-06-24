import { useState, useEffect, useCallback } from "react"
import axios from "axios"
import api from "../api"
import { useSocket } from "../context/SocketContext"

// Helper: minutes elapsed since order was placed
function getMinutes(createdAt) {
  return Math.floor((new Date() - new Date(createdAt)) / 60000)
}

// Toggle Switch component
function ReadySwitch({ orderId, onReady }) {
  const [isOn, setIsOn] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const handleToggle = () => {
    if (isOn) return // already on
    setConfirming(true)
  }

  const confirm = async () => {
    setIsOn(true)
    setConfirming(false)
    // Wait a moment so user sees green flash before ticket disappears
    await new Promise((r) => setTimeout(r, 800))
    onReady(orderId)
  }

  return (
    <>
      <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80">
        <span className={`text-sm font-bold uppercase tracking-wider transition ${isOn ? "text-green-400" : "text-zinc-400"}`}>
          {isOn ? "✓ ORDER READY" : "Mark as Ready"}
        </span>
        <button
          onClick={handleToggle}
          disabled={isOn}
          className={`relative w-14 h-7 rounded-full transition-all duration-300 focus:outline-none ${
            isOn ? "bg-green-500 shadow-lg shadow-green-500/40" : "bg-zinc-700 hover:bg-zinc-600"
          }`}
        >
          <span
            className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all duration-300 ${
              isOn ? "left-8" : "left-1"
            }`}
          />
        </button>
      </div>

      {/* Confirmation Overlay */}
      {confirming && (
        <div className="absolute inset-0 bg-black/70 rounded-2xl flex flex-col items-center justify-center gap-4 z-10 backdrop-blur-sm">
          <p className="text-white font-bold text-base text-center px-4">Mark this order as ready?</p>
          <div className="flex gap-3">
            <button
              onClick={() => setConfirming(false)}
              className="bg-zinc-700 hover:bg-zinc-600 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition"
            >
              Cancel
            </button>
            <button
              onClick={confirm}
              className="bg-green-500 hover:bg-green-400 px-5 py-2.5 rounded-xl text-sm font-black text-black transition"
            >
              Yes, Ready!
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function KitchenScreen() {
  const [kitchenOrders, setKitchenOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [checkedItems, setCheckedItems] = useState({}) // item_id -> bool
  const [now, setNow] = useState(new Date())
  const { socket } = useSocket()

  // Tick clock every 30s to refresh timers
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(tick)
  }, [])

  // Socket.io: re-fetch immediately when any order changes
  useEffect(() => {
    if (!socket) return
    const handleUpdate = () => fetchOrders()
    socket.on("order_update", handleUpdate)
    return () => socket.off("order_update", handleUpdate)
  }, [socket, fetchOrders])

  // Initial load + 30s safety fallback poll
  useEffect(() => {
    fetchOrders()
    const timer = setInterval(fetchOrders, 30000)
    return () => clearInterval(timer)
  }, [fetchOrders])

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get("/orders")
      const active = res.data
        .filter((o) => o.status === "pending" || o.status === "preparing")
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      setKitchenOrders(active)
    } catch (e) {
      console.error("Kitchen fetch error:", e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const handleReady = async (orderId) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: "served" })
      // Remove from local state immediately for snappy UX
      setKitchenOrders((prev) => prev.filter((o) => o.id !== orderId))
    } catch (e) {
      console.error("Failed to update order status:", e)
    }
  }

  const toggleItem = (itemId) => {
    setCheckedItems((prev) => ({ ...prev, [itemId]: !prev[itemId] }))
  }

  return (
    <div className="min-h-screen w-screen bg-zinc-950 text-white overflow-hidden flex flex-col" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ── HEADER BAR ── */}
      <header className="flex-shrink-0 bg-zinc-900/80 backdrop-blur border-b border-zinc-800 px-4 md:px-8 py-3 md:py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/logo.jpg"
            alt="Persian Qureshi Mandi"
            className="w-9 h-9 md:w-11 md:h-11 rounded-xl object-cover border border-zinc-700"
          />
          <div className="flex items-center gap-3">
            <div>
              <p className="text-white font-black text-base md:text-xl leading-none tracking-wide">
                Persian <span className="text-orange-400">Qureshi Mandi</span>
              </p>
              <p className="text-zinc-500 text-[10px] md:text-xs mt-0.5 font-semibold uppercase tracking-widest">Kitchen Display</p>
            </div>
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-500/50 ml-1"></div>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-5">
          <div className="hidden sm:block text-zinc-400 text-sm font-semibold">
            {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
          </div>
          <div className="bg-zinc-800 border border-zinc-700 px-3 md:px-4 py-1.5 md:py-2 rounded-xl text-xs md:text-sm font-bold text-zinc-300">
            {kitchenOrders.length === 0
              ? "No tickets"
              : `${kitchenOrders.length} ticket${kitchenOrders.length > 1 ? "s" : ""} active`}
          </div>
        </div>
      </header>

      {/* ── TICKET GRID ── */}
      <main className="flex-1 p-6 overflow-y-auto">
        {isLoading ? (
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-zinc-500 text-sm">Connecting to order queue...</span>
            </div>
          </div>
        ) : kitchenOrders.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-600">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-20 h-20 text-zinc-800" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-2xl font-bold text-zinc-500">All clear!</p>
            <p className="text-sm text-zinc-700">Waiting for new orders from POS...</p>
          </div>
        ) : (
          <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
            {kitchenOrders.map((order) => {
              const minutes = Math.floor((now - new Date(order.created_at)) / 60000)
              const isParcel = order.order_type === "Takeaway"
              const isPreparing = order.status === "preparing"
              const isUrgent = minutes >= 15
              const isWarning = minutes >= 8 && minutes < 15

              return (
                <div
                  key={order.id}
                  className={`relative bg-zinc-900 rounded-2xl border flex flex-col overflow-hidden transition-all duration-300 shadow-xl ${
                    isUrgent
                      ? "border-red-500/60 shadow-red-500/10"
                      : isPreparing
                      ? "border-orange-500/60 shadow-orange-500/10"
                      : "border-zinc-800"
                  }`}
                >
                  {/* Card Top Strip — color coded by type */}
                  <div className={`h-1.5 w-full ${isParcel ? "bg-blue-500" : "bg-orange-500"}`} />

                  {/* Card Header */}
                  <div className="px-5 pt-4 pb-3 border-b border-zinc-800 flex items-start justify-between gap-3">
                    <div>
                      {/* ORDER TYPE BADGE — largest element, most prominent */}
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest mb-2 ${
                        isParcel
                          ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                          : "bg-orange-500/15 text-orange-300 border border-orange-500/30"
                      }`}>
                        {isParcel ? (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                            Parcel / Takeaway
                          </>
                        ) : (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 13h2l2 5h10l2-5h2M3 13l2-7h14l2 7M3 13H1m20 0h2" /></svg>
                            Ready to Serve
                          </>
                        )}
                      </div>

                      <div className="flex items-baseline gap-2">
                        <h2 className="text-3xl font-black text-white leading-none">
                          {isParcel ? "Parcel" : `Table ${order.table_number || "?"}`}
                        </h2>
                        <span className="text-zinc-600 text-sm font-semibold">#{order.bill_no || order.id}</span>
                      </div>
                    </div>

                    {/* Timer */}
                    <div className={`flex-shrink-0 flex flex-col items-center px-3 py-2 rounded-xl border font-black transition ${
                      isUrgent
                        ? "bg-red-500/10 border-red-500/30 text-red-400 animate-pulse"
                        : isWarning
                        ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-400"
                        : "bg-zinc-800 border-zinc-700 text-zinc-400"
                    }`}>
                      <span className="text-2xl leading-none">{minutes}</span>
                      <span className="text-[9px] uppercase tracking-wider mt-0.5">min</span>
                    </div>
                  </div>

                  {/* Items Checklist */}
                  <div className="px-5 py-4 flex-1 space-y-3">
                    {order.items.map((item) => {
                      const checked = !!checkedItems[item.id]
                      return (
                        <button
                          key={item.id}
                          onClick={() => toggleItem(item.id)}
                          className="w-full flex items-center gap-3.5 text-left"
                        >
                          {/* Checkbox */}
                          <div className={`w-6 h-6 flex-shrink-0 rounded-md border-2 flex items-center justify-center transition-all ${
                            checked
                              ? "bg-green-500 border-green-500"
                              : "border-zinc-600 bg-zinc-950 hover:border-zinc-400"
                          }`}>
                            {checked && (
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>

                          <div className="flex-1 flex items-baseline justify-between">
                            <span className={`text-lg font-bold transition ${checked ? "text-zinc-600 line-through" : "text-white"}`}>
                              {item.product_name}
                            </span>
                            <span className={`text-base font-black ml-3 transition ${checked ? "text-zinc-700" : "text-orange-400"}`}>
                              ×{item.quantity}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Order Note */}
                  {order.notes && (
                    <div className="mx-5 mb-4 p-3 bg-zinc-950/80 rounded-xl border border-zinc-800 text-xs text-orange-400 font-semibold">
                      <span className="text-[9px] text-zinc-550 uppercase tracking-widest block mb-1">Kitchen Instruction</span>
                      {order.notes}
                    </div>
                  )}

                  {/* Ready Toggle */}
                  <div className="px-5 pb-5">
                    <ReadySwitch orderId={order.id} onReady={handleReady} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

export default KitchenScreen

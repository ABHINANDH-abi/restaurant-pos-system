import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import MainLayout from "../layout/mainlayout"
import { useAuth } from "../context/AuthContext"
import { useSocket } from "../context/SocketContext"
import api from "../api"
import {
  Coffee,
  Receipt,
  Printer,
  CreditCard,
  User,
  MapPin,
  ClipboardList,
  Plus,
  Activity,
  LogOut,
} from "lucide-react"

const formatDate = (dateVal) => {
  const d = new Date(dateVal || new Date());
  if (isNaN(d.getTime())) return { dateStr: "", timeStr: "", dateTimeStr: "" };
  const day = String(d.getDate()).padStart(2, '0');
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return {
    dateStr: `${day}-${month}-${year}`,
    timeStr: `${hours}:${minutes}`,
    dateTimeStr: `${day}-${month}-${year} ${hours}:${minutes}`
  };
};

function Dashboard() {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const { socket } = useSocket()

  // Active orders state
  const [orders, setOrders] = useState([])
  const [tables, setTables] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedSpot, setSelectedSpot] = useState(null) // { type: 'Dine In' | 'Takeaway', key: string, order: object | null }
  const [activeTab, setActiveTab] = useState("AC") // "AC", "Non-AC", "Takeaway"
  const [viewMode, setViewMode] = useState("grid") // default to grid view as preferred by user

  // Settlement UI state
  const [paymentMethod, setPaymentMethod] = useState("Cash")
  const [isSaving, setIsSaving] = useState(false)
  const [printModalOpen, setPrintModalOpen] = useState(false)
  const [printDetails, setPrintDetails] = useState(null)
  const [ratingSelected, setRatingSelected] = useState(0)
  const [ratingSaved, setRatingSaved] = useState(false)
  const [discountValue, setDiscountValue] = useState(0)
  const [discountType, setDiscountType] = useState("flat")

  // Derived state: Currently active order under inspection
  const activeOrder = selectedSpot && selectedSpot.orders
    ? selectedSpot.orders.find((o) => o.id === selectedSpot.selectedOrderId)
    : null

  const inspectorSubtotal = activeOrder
    ? activeOrder.items.reduce((sum, item) => sum + parseFloat(item.price || 0) * (item.quantity || 0), 0)
    : 0
  const inspectorAppliedDiscount = discountType === "flat"
    ? parseFloat(discountValue || 0)
    : parseFloat(((inspectorSubtotal * (discountValue || 0)) / 100).toFixed(2))
  const inspectorNetTotal = Math.max(0, parseFloat((inspectorSubtotal - inspectorAppliedDiscount).toFixed(2)))

  useEffect(() => {
    if (activeOrder) {
      setDiscountValue(activeOrder.discount || 0)
      setDiscountType("flat")
    } else {
      setDiscountValue(0)
    }
  }, [activeOrder?.id])

  const handleSaveRating = async (stars) => {
    if (!printDetails || !printDetails.id) return
    setRatingSelected(stars)
    try {
      await api.patch(`/orders/${printDetails.id}/status`, {
        status: printDetails.status,
        employee_rating: stars,
      })
      setRatingSaved(true)
    } catch (error) {
      console.error("Error saving rating:", error)
      alert("Failed to submit rating feedback.")
    }
  }

  const handleClosePrintModal = () => {
    setPrintModalOpen(false)
    setPrintDetails(null)
    setRatingSelected(0)
    setRatingSaved(false)
  }

  const fetchTables = async () => {
    try {
      const res = await api.get("/tables")
      if (res.data.success) {
        setTables(res.data.tables)
      }
    } catch (err) {
      console.error("Error fetching tables:", err)
    }
  }

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get("/orders")
      // Filter out completed ones, leaving pending, preparing, served, printed
      const activeOrders = res.data.filter(
        (o) => o.status && o.status.toLowerCase() !== "completed"
      )
      setOrders(activeOrders)
    } catch (err) {
      console.error("Error fetching active orders:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Socket.io real-time updates — re-fetch immediately on server push
  useEffect(() => {
    if (!socket) return
    const handleOrderUpdate = () => { fetchOrders() }
    const handleTableUpdate = () => { fetchTables(); fetchOrders() }
    socket.on("order_update", handleOrderUpdate)
    socket.on("table_update", handleTableUpdate)
    return () => {
      socket.off("order_update", handleOrderUpdate)
      socket.off("table_update", handleTableUpdate)
    }
  }, [socket, fetchOrders])

  // Initial load + 30s safety-net fallback poll (in case WebSocket drops)
  useEffect(() => {
    fetchOrders()
    fetchTables()
    const timer = setInterval(() => {
      fetchOrders()
      fetchTables()
    }, 30000) // 30s safety fallback only
    return () => clearInterval(timer)
  }, [fetchOrders])

  const handleAddTable = async () => {
    const section = activeTab
    const currentSectionTables = tables.filter((t) => t.section === section)
    let maxNum = 0
    currentSectionTables.forEach((t) => {
      const match = t.table_number.match(/\d+$/)
      if (match) {
        const num = parseInt(match[0])
        if (num > maxNum) maxNum = num
      }
    })
    const defaultSuggestion = `${section}-${maxNum + 1}`
    const tableNoInput = prompt(`Add table to ${section} section. Enter table label:`, defaultSuggestion)
    if (!tableNoInput || !tableNoInput.trim()) return

    try {
      const response = await api.post("/tables/add", {
        table_number: tableNoInput.trim(),
        section: section,
      })
      if (response.data.success) {
        alert(response.data.message)
        fetchTables()
      }
    } catch (err) {
      console.error("Error adding table:", err)
      alert(err.response?.data?.message || "Failed to add table.")
    }
  }

  // Generate table list keys dynamically from DB
  const acTables = tables.filter((t) => t.section === "AC").map((t) => t.table_number)
  const nonAcTables = tables.filter((t) => t.section === "Non-AC").map((t) => t.table_number)

  // Get active orders for a given spot key
  const getActiveOrdersForSpot = (spotKey, orderType) => {
    return orders.filter(
      (o) =>
        o.order_type === orderType &&
        o.table_number === spotKey
    )
  }



  // Get color configurations depending on order status
  const getSpotStatusStyles = (spotOrders) => {
    if (!spotOrders || spotOrders.length === 0) {
      // Vacant
      return {
        bg: "bg-zinc-900/50 hover:bg-zinc-800/80 border-zinc-800 hover:border-green-500/40 text-zinc-400",
        badge: "bg-zinc-800 text-zinc-400 border-zinc-700",
        dot: "bg-green-500 shadow-green-500/50",
        label: "Vacant",
      }
    }
    const allPrinted = spotOrders.every((o) => o.status?.toLowerCase() === "printed")
    if (allPrinted) {
      // Printed status -> Blue/Indigo theme
      return {
        bg: "bg-blue-600/10 hover:bg-blue-600/20 border-blue-500/40 hover:border-blue-500 text-blue-100 shadow-lg shadow-blue-500/5",
        badge: "bg-blue-500/20 text-blue-300 border-blue-500/30",
        dot: "bg-blue-400 shadow-blue-400/50 animate-pulse",
        label: "Bill Printed",
      }
    }
    // Engaged (pending, preparing, served) -> Orange/Amber theme
    return {
      bg: "bg-amber-600/10 hover:bg-amber-600/20 border-amber-500/40 hover:border-amber-500 text-amber-100 shadow-lg shadow-amber-500/5",
      badge: "bg-amber-500/20 text-amber-300 border-amber-500/30",
      dot: "bg-amber-400 shadow-amber-400/50 animate-pulse",
      label: "Engaged",
    }
  }

  // Handle clicking a table or takeaway
  const handleSpotClick = (spotKey, orderType) => {
    const activeOrders = getActiveOrdersForSpot(spotKey, orderType)
    if (activeOrders.length === 0) {
      // Vacant -> Redirect directly to place a new order
      navigate(`/billing?table=${spotKey}&type=${orderType}`)
    } else {
      // Engaged / Printed -> Open in Inspector
      setSelectedSpot({
        type: orderType,
        key: spotKey,
        orders: activeOrders,
        selectedOrderId: activeOrders[0].id,
      })
      setPaymentMethod(activeOrders[0].payment?.method || "Cash")
    }
  }

  // Sync selected spot details if order updates
  useEffect(() => {
    if (!selectedSpot) return
    let updatedOrders = []
    if (selectedSpot.type === "Takeaway") {
      const orderId = selectedSpot.selectedOrderId || (selectedSpot.orders && selectedSpot.orders[0]?.id)
      const tkOrder = orders.find((o) => o.id === orderId)
      if (tkOrder) {
        updatedOrders = [tkOrder]
      }
    } else {
      updatedOrders = orders.filter(
        (o) => o.order_type === "Dine In" && o.table_number === selectedSpot.key
      )
    }

    if (updatedOrders.length > 0) {
      setSelectedSpot((prev) => {
        const isSame = prev.orders &&
          prev.orders.length === updatedOrders.length &&
          prev.orders.every((o, idx) => o.id === updatedOrders[idx].id && o.status === updatedOrders[idx].status && o.total_amount === updatedOrders[idx].total_amount)
        if (isSame) return prev
        const stillExists = updatedOrders.some((o) => o.id === prev.selectedOrderId)
        const nextOrderId = stillExists ? prev.selectedOrderId : updatedOrders[0].id
        return {
          ...prev,
          orders: updatedOrders,
          selectedOrderId: nextOrderId,
        }
      })
    } else {
      setSelectedSpot(null)
    }
  }, [orders, selectedSpot?.key, selectedSpot?.type])

  // Admin Print Bill action
  const handlePrintBill = async () => {
    if (!selectedSpot || !activeOrder) return
    const orderId = activeOrder.id

    setIsSaving(true)
    try {
      const response = await api.patch(`/orders/${orderId}/status`, {
        status: "printed",
        discount: isAdmin ? inspectorAppliedDiscount : undefined,
        total_amount: isAdmin ? inspectorNetTotal : undefined,
      })
      if (response.data.success) {
        // Refresh local orders
        fetchOrders()
        // Open receipt modal and trigger print
        setPrintDetails({
          ...activeOrder,
          status: "printed",
          discount: isAdmin ? inspectorAppliedDiscount : activeOrder.discount,
          total_amount: isAdmin ? inspectorNetTotal : activeOrder.total_amount,
        })
        setPrintModalOpen(true)
        setTimeout(() => {
          window.print()
        }, 500)
      }
    } catch (err) {
      console.error("Error printing receipt:", err)
      alert("Failed to set order status to Printed.")
    } finally {
      setIsSaving(false)
    }
  }

  // Admin Settle Payment action
  const handleSettlePayment = async () => {
    if (!selectedSpot || !activeOrder) return
    const orderId = activeOrder.id

    setIsSaving(true)
    try {
      const response = await api.patch(`/orders/${orderId}/status`, {
        status: "completed",
        payment_method: paymentMethod,
        discount: isAdmin ? inspectorAppliedDiscount : undefined,
        total_amount: isAdmin ? inspectorNetTotal : undefined,
      })
      if (response.data.success) {
        // Refresh local orders
        fetchOrders()
        // Open receipt completed modal and trigger print
        setPrintDetails({
          ...activeOrder,
          status: "completed",
          paymentMethod: paymentMethod,
          discount: isAdmin ? inspectorAppliedDiscount : activeOrder.discount,
          total_amount: isAdmin ? inspectorNetTotal : activeOrder.total_amount,
        })
        setPrintModalOpen(true)
        setTimeout(() => {
          window.print()
        }, 500)
      }
    } catch (err) {
      console.error("Error settling payment:", err)
      alert("Failed to finalize order payment.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleMergeBills = async (linkedTakeaways) => {
    if (!selectedSpot || !activeOrder || !linkedTakeaways || linkedTakeaways.length === 0) return
    setIsSaving(true)
    try {
      for (const tk of linkedTakeaways) {
        await api.post("/orders/merge", {
          dineInOrderId: activeOrder.id,
          takeawayOrderId: tk.id,
        })
      }
      alert("Takeaway bills successfully merged into Dine-In table bill!")
      fetchOrders()
    } catch (err) {
      console.error("Error merging bills:", err)
      alert("Failed to merge bills. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleMergeAllSpotBills = async () => {
    if (!selectedSpot || !selectedSpot.orders || selectedSpot.orders.length <= 1) return
    setIsSaving(true)
    try {
      const mainOrder = selectedSpot.orders[0]
      const otherOrders = selectedSpot.orders.slice(1)
      
      for (const order of otherOrders) {
        await api.post("/orders/merge", {
          dineInOrderId: mainOrder.id,
          takeawayOrderId: order.id,
        })
      }
      alert("All orders for this table have been successfully merged!")
      fetchOrders()
    } catch (err) {
      console.error("Error merging bills:", err)
      alert("Failed to merge bills. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  const renderTableFloorMap = (tablesList, sectionType) => {
    // Coordinate maps for tables in each section
    const positions = sectionType === "AC" ? {
      "AC-1": { left: "8%", top: "15%", shape: "round" },
      "AC-2": { left: "22%", top: "15%", shape: "round" },
      "AC-3": { left: "36%", top: "15%", shape: "round" },
      "AC-4": { left: "50%", top: "15%", shape: "round" },
      "AC-5": { left: "15%", top: "45%", shape: "circle" },
      "AC-6": { left: "32%", top: "45%", shape: "circle" },
      "AC-7": { left: "49%", top: "45%", shape: "circle" },
      "AC-8": { left: "8%", top: "78%", shape: "round" },
      "AC-9": { left: "22%", top: "78%", shape: "round" },
      "AC-10": { left: "36%", top: "78%", shape: "round" },
      "AC-11": { left: "80%", top: "25%", shape: "square", label: "VIP Cabin 1" },
      "AC-12": { left: "80%", top: "65%", shape: "square", label: "VIP Cabin 2" },
    } : {
      "Non-AC-1": { left: "10%", top: "15%", shape: "round" },
      "Non-AC-2": { left: "10%", top: "45%", shape: "round" },
      "Non-AC-3": { left: "10%", top: "75%", shape: "round" },
      "Non-AC-4": { left: "34%", top: "15%", shape: "circle" },
      "Non-AC-5": { left: "34%", top: "45%", shape: "circle" },
      "Non-AC-6": { left: "34%", top: "75%", shape: "circle" },
      "Non-AC-7": { left: "58%", top: "15%", shape: "circle" },
      "Non-AC-8": { left: "58%", top: "45%", shape: "circle" },
      "Non-AC-9": { left: "58%", top: "75%", shape: "circle" },
      "Non-AC-10": { left: "82%", top: "15%", shape: "square" },
      "Non-AC-11": { left: "82%", top: "45%", shape: "square" },
      "Non-AC-12": { left: "82%", top: "75%", shape: "square" },
    };

    return (
      <div className="w-full overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-zinc-700">
        <div className="relative min-w-[800px] h-[520px] bg-zinc-950/80 border border-zinc-800 rounded-3xl overflow-hidden p-6 shadow-inner select-none mb-6">
          {/* Grid pattern background for architectural blueprint feel */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293708_1px,transparent_1px),linear-gradient(to_bottom,#1f293708_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none opacity-30"></div>
        
        {/* Architectural Fixtures & Zones */}
        {sectionType === "AC" ? (
          <>
            {/* VIP Lounge Partition */}
            <div className="absolute right-0 top-0 bottom-0 w-[30%] border-l-2 border-dashed border-zinc-800 bg-zinc-900/10 flex flex-col items-center justify-between p-4">
              <span className="text-[10px] tracking-widest text-orange-500/50 font-black uppercase rotate-90 my-auto">⭐ VIP PREMIUM ROOMS</span>
            </div>
            
            {/* Entrance */}
            <div className="absolute left-[3%] bottom-0 w-24 h-4 bg-zinc-800 border-x border-t border-zinc-700 flex items-center justify-center rounded-t-lg">
              <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Main Entrance</span>
            </div>

            {/* Cashier Counter */}
            <div className="absolute left-[65%] top-[12%] w-24 h-16 bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col items-center justify-center shadow-lg">
              <span className="text-[8px] font-black text-orange-400/80 uppercase tracking-wider">Cashier / Bar</span>
              <span className="text-[9px] text-zinc-500 mt-1 font-bold">💳 Reception</span>
            </div>

            {/* Live Buffer Zone */}
            <div className="absolute left-[45%] top-[82%] w-32 h-10 bg-zinc-900/40 border border-dashed border-zinc-850 rounded-xl flex items-center justify-center">
              <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-widest">🍽️ Waiter Station</span>
            </div>
          </>
        ) : (
          <>
            {/* General Dining partitions */}
            <div className="absolute left-0 top-[40%] bottom-[40%] w-4 bg-zinc-800 border-y border-r border-zinc-700 flex items-center justify-center rounded-r-lg">
              <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest rotate-90">Server Door</span>
            </div>

            {/* Entrance */}
            <div className="absolute right-8 bottom-0 w-28 h-4 bg-zinc-800 border-x border-t border-zinc-700 flex items-center justify-center rounded-t-lg">
              <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Main Entrance</span>
            </div>

            {/* Kitchen Hatch */}
            <div className="absolute left-[45%] top-0 w-36 h-4 bg-zinc-800 border-x border-b border-zinc-700 flex items-center justify-center rounded-b-lg">
              <span className="text-[8px] font-black text-red-500/70 uppercase tracking-widest">🔥 Kitchen Hatch</span>
            </div>

            {/* Center aisle label */}
            <div className="absolute left-[20%] right-[25%] top-[50%] -translate-y-1/2 border-t border-dashed border-zinc-900/50 flex justify-center">
              <span className="bg-zinc-950 px-3 text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Aisle / Passage</span>
            </div>
          </>
        )}

        {/* Render Tables */}
        {tablesList.map((spotKey) => {
          const idx = tablesList.indexOf(spotKey);
          const pos = positions[spotKey] || { 
            left: `${10 + (idx % 5) * 16}%`, 
            top: `${15 + Math.floor(idx / 5) * 20}%`, 
            shape: "circle" 
          };
          const spotOrders = getActiveOrdersForSpot(spotKey, "Dine In");
          const styles = getSpotStatusStyles(spotOrders);
          const isSelected = selectedSpot && selectedSpot.key === spotKey && selectedSpot.type === "Dine In";
          const totalAmount = spotOrders.reduce((sum, o) => sum + o.total_amount, 0);

          // Render shape specific borders
          const shapeClass = pos.shape === "circle" 
            ? "rounded-full" 
            : pos.shape === "square" 
              ? "rounded-2xl" 
              : "rounded-xl";

          return (
            <button
              key={spotKey}
              onClick={() => handleSpotClick(spotKey, "Dine In")}
              style={{ left: pos.left, top: pos.top }}
              className={`absolute w-[72px] h-[72px] p-2 flex flex-col justify-between items-center transition-all duration-300 hover:scale-[1.05] border shadow-md ${shapeClass} ${styles.bg} ${
                isSelected ? "ring-4 ring-orange-500/50 scale-105 border-orange-500 z-10" : ""
              }`}
            >
              {/* Table No / Status Dot */}
              <div className="flex justify-between items-center w-full px-0.5">
                <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`}></span>
                <span className="text-[7px] font-black tracking-tighter opacity-30">
                  {pos.shape === "circle" ? "● CIRC" : "■ REC"}
                </span>
              </div>

              {/* Center Table identifier */}
              <div className="text-center my-auto">
                <p className="text-[7px] text-zinc-500 font-extrabold uppercase tracking-widest leading-none">TBL</p>
                <h4 className="text-sm font-black text-white group-hover:text-orange-400 tracking-tight leading-tight">
                  {spotKey.split("-").pop()}
                </h4>
              </div>

              {/* Bottom total or vacant label */}
              <div className="w-full text-center">
                {spotOrders.length > 0 ? (
                  <span className="text-[8px] font-extrabold text-orange-400 block truncate">
                    ₹{totalAmount}
                  </span>
                ) : (
                  <span className="text-[7px] font-black text-green-500 block">
                    FREE
                  </span>
                )}
              </div>

              {/* Real-time Order Count Badge */}
              {spotOrders.length > 1 && (
                <div className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 bg-orange-500 text-black border border-zinc-950 font-black rounded-full flex items-center justify-center text-[8px] shadow-lg">
                  {spotOrders.length}
                </div>
              )}
            </button>
          );
        })}
        </div>
      </div>
    );
  };

  const renderTableGrid = (tablesList) => {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
        {tablesList.map((spotKey) => {
          const spotOrders = getActiveOrdersForSpot(spotKey, "Dine In")
          const styles = getSpotStatusStyles(spotOrders)
          const isSelected = selectedSpot && selectedSpot.key === spotKey && selectedSpot.type === "Dine In"
          const totalAmount = spotOrders.reduce((sum, o) => sum + o.total_amount, 0)

          return (
            <button
              key={spotKey}
              onClick={() => handleSpotClick(spotKey, "Dine In")}
              className={`p-5 rounded-2xl border text-left flex flex-col justify-between h-36 transition-all duration-300 relative overflow-hidden group ${styles.bg} ${
                isSelected ? "ring-2 ring-orange-500 scale-[1.02] border-orange-500" : ""
              }`}
            >
              <div className="flex justify-between items-start w-full">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full shadow ${styles.dot}`}></span>
                  <span className="text-[10px] uppercase font-bold tracking-widest opacity-80">
                    Table
                  </span>
                </div>
                <div className="flex gap-1.5 items-center">
                  {spotOrders.length > 1 && (
                    <span className="text-[9px] bg-orange-500/20 text-orange-300 border border-orange-500/30 px-1.5 py-0.5 rounded font-bold">
                      {spotOrders.length} Orders
                    </span>
                  )}
                  <span className={`text-[9px] font-bold border px-1.5 py-0.5 rounded uppercase ${styles.badge}`}>
                    {styles.label}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-2xl font-black tracking-tight mt-1 group-hover:text-white">
                  {spotKey.split("-").pop()}
                </h3>
                {spotOrders.length > 0 ? (
                  <div className="mt-2 text-xs font-semibold flex justify-between items-baseline">
                    <span className="opacity-70 font-bold">
                      {spotOrders.length === 1 ? `Order #${spotOrders[0].id}` : `${spotOrders.length} Groups`}
                    </span>
                    <span className="text-sm font-extrabold text-orange-400">₹{totalAmount}</span>
                  </div>
                ) : (
                  <p className="text-[11px] opacity-50 mt-2 font-medium">Click to place order</p>
                )}
              </div>
            </button>
          )
        })}
      </div>
    )
  }

  // Active takeaways count
  const activeTakeaways = orders.filter((o) => o.order_type === "Takeaway")

  // Find linked takeaways for selected spot (if it's a Dine In table)
  const linkedTakeaways = selectedSpot && selectedSpot.type === "Dine In"
    ? orders.filter((o) => o.order_type === "Takeaway" && o.table_number === selectedSpot.key)
    : []

  return (
    <MainLayout>
      <div className="flex flex-col lg:grid lg:grid-cols-3 gap-6 h-full print:hidden">
        
        {/* LEFT SIDE: TABLES & SECTIONS */}
        <div className="lg:col-span-2 flex flex-col h-full">
          
          {/* Header */}
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
                Restaurant Tables
              </h1>
              <p className="text-zinc-400 mt-1">Select a table to place order, modify items, or process payment</p>
            </div>
            
            <div className="flex gap-3 items-center">
              {activeTab !== "Takeaway" && (
                <div className="bg-zinc-900 border border-zinc-800 p-1 rounded-xl flex gap-1">
                  <button
                    onClick={() => setViewMode("grid")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      viewMode === "grid"
                        ? "bg-zinc-800 text-white font-extrabold"
                        : "text-zinc-500 hover:text-zinc-350"
                    }`}
                  >
                    Grid View
                  </button>
                  <button
                    onClick={() => setViewMode("map")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      viewMode === "map"
                        ? "bg-zinc-800 text-white font-extrabold"
                        : "text-zinc-500 hover:text-zinc-350"
                    }`}
                  >
                    🗺 Floor Map
                  </button>
                </div>
              )}
              <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
                POS Sync Live
              </div>
            </div>
          </div>

          {/* Room Category Tabs */}
          <div className="flex justify-between items-center mb-6 border-b border-zinc-850 pb-3 gap-4">
            <div className="flex gap-2.5 overflow-x-auto">
              {[
                { id: "AC", label: "❄️ AC Section" },
                { id: "Non-AC", label: "🍽 General Room (Non-AC)" },
                { id: "Takeaway", label: `📦 Takeaways (${activeTakeaways.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 py-3 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                    activeTab === tab.id
                      ? "bg-orange-500 text-black border-orange-400"
                      : "bg-zinc-900 text-zinc-400 border-zinc-850 hover:bg-zinc-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab !== "Takeaway" && (
              <button
                onClick={handleAddTable}
                className="bg-orange-500/10 hover:bg-orange-500 text-orange-400 hover:text-black border border-orange-500/20 px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 shrink-0"
              >
                <Plus size={14} />
                Add Table
              </button>
            )}
          </div>

          {/* Dynamic Grid Layout */}
          <div className="flex-1 overflow-y-auto max-h-[calc(100vh-230px)] pr-1">
            {isLoading ? (
              <div className="h-[40vh] flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-zinc-400 text-xs">Fetching table states...</p>
                </div>
              </div>
            ) : activeTab === "AC" ? (
              viewMode === "map" ? renderTableFloorMap(acTables, "AC") : renderTableGrid(acTables)
            ) : activeTab === "Non-AC" ? (
              viewMode === "map" ? renderTableFloorMap(nonAcTables, "Non-AC") : renderTableGrid(nonAcTables)
            ) : (
              // TAKEAWAY SECTION
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                
                {/* Create Takeaway Card */}
                <button
                  onClick={() => navigate("/billing?type=Takeaway")}
                  className="p-5 rounded-2xl border border-dashed border-zinc-800 hover:border-orange-500/50 bg-zinc-900/20 hover:bg-zinc-900/40 text-zinc-400 hover:text-white flex flex-col items-center justify-center h-36 transition-all duration-300"
                >
                  <Plus size={28} className="text-orange-400 mb-2" />
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    New Takeaway
                  </span>
                  <span className="text-[10px] opacity-60 mt-1">Place parcel order</span>
                </button>

                {/* Active Takeaways List */}
                {activeTakeaways.map((takeaway) => {
                  const styles = getSpotStatusStyles(takeaway)
                  const isSelected = selectedSpot && selectedSpot.key === `TK-${takeaway.id}` && selectedSpot.type === "Takeaway"

                  return (
                    <button
                      key={takeaway.id}
                      onClick={() => handleSpotClick(`TK-${takeaway.id}`, "Takeaway")}
                      className={`p-5 rounded-2xl border text-left flex flex-col justify-between h-36 transition-all duration-300 relative overflow-hidden group ${styles.bg} ${
                        isSelected ? "ring-2 ring-orange-500 scale-[1.02] border-orange-500" : ""
                      }`}
                    >
                      <div className="flex justify-between items-start w-full">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full shadow ${styles.dot}`}></span>
                          <span className="text-[10px] uppercase font-bold tracking-widest opacity-80">
                            Parcel
                          </span>
                        </div>
                        <span className={`text-[9px] font-bold border px-1.5 py-0.5 rounded uppercase ${styles.badge}`}>
                          {styles.label}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-2xl font-black tracking-tight mt-1 group-hover:text-white">
                          #{takeaway.id}
                        </h3>
                        <div className="mt-2 text-xs font-semibold flex justify-between items-baseline">
                          <span className="opacity-70">
                            {takeaway.items.reduce((sum, item) => sum + item.quantity, 0)} items
                          </span>
                          <span className="text-sm font-extrabold text-orange-400">₹{takeaway.total_amount}</span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

      {/* Mobile Drawer Backdrop */}
      {selectedSpot && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSelectedSpot(null)}
        />
      )}

      {/* RIGHT SIDE: TABLE DETAILS INSPECTOR */}
      <div className={`
        lg:relative lg:translate-y-0 lg:h-[calc(100vh-85px)] lg:w-auto lg:bg-zinc-900 lg:border lg:border-zinc-800 lg:rounded-3xl lg:shadow-2xl lg:flex lg:flex-col lg:p-5 lg:opacity-100
        fixed inset-x-0 bottom-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-3xl p-5 flex flex-col max-h-[85vh] shadow-2xl shadow-black/80 transition-transform duration-300 ease-in-out overflow-y-auto
        ${selectedSpot ? 'translate-y-0' : 'translate-y-full lg:translate-y-0'}
      `}>
        {/* Mobile close button drawer header */}
        <div className="lg:hidden flex justify-between items-center pb-3 border-b border-zinc-800 mb-4">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Table Inspector</span>
          <button 
            onClick={() => setSelectedSpot(null)} 
            className="text-sm font-extrabold text-orange-400 hover:text-orange-300"
          >
            ✕ Close Drawer
          </button>
        </div>

        {selectedSpot && activeOrder ? (
            <div className="flex flex-col h-full space-y-6">
              
              {/* Header Details */}
              <div className="border-b border-zinc-800 pb-4">
                <span className="text-[10px] font-bold uppercase tracking-widest text-orange-400">
                  Table Inspector
                </span>
                <h2 className="text-3xl font-black text-white mt-1">
                  {selectedSpot.type === "Takeaway" ? `Parcel #${activeOrder.id}` : `Table ${selectedSpot.key.split("-").pop()}`}
                </h2>
                <div className="flex items-center gap-2 text-xs text-zinc-500 mt-2">
                  <MapPin size={13} className="text-zinc-500" />
                  <span>{activeOrder.order_type} · {selectedSpot.key}</span>
                </div>
              </div>

              {/* Group Selector (if multiple active orders) */}
              {selectedSpot.orders && selectedSpot.orders.length > 1 && (
                <div className="space-y-2">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">
                    Select Customer Group
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-none">
                    {selectedSpot.orders.map((o, idx) => (
                      <button
                        key={o.id}
                        onClick={() => setSelectedSpot(prev => ({ ...prev, selectedOrderId: o.id }))}
                        className={`px-3.5 py-2.5 text-xs font-bold rounded-xl border transition whitespace-nowrap ${
                          selectedSpot.selectedOrderId === o.id
                            ? "bg-orange-500 text-black border-orange-400"
                            : "bg-zinc-950 text-zinc-400 border-zinc-850 hover:bg-zinc-800"
                        }`}
                      >
                        Group {idx + 1} (₹{o.total_amount})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Order Status Indicator Card */}
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                activeOrder.status === "printed"
                  ? "bg-blue-500/5 border-blue-500/20 text-blue-300"
                  : "bg-amber-500/5 border-amber-500/20 text-amber-300"
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${
                    activeOrder.status === "printed" ? "bg-blue-400" : "bg-amber-400"
                  }`}></div>
                  <span className="text-xs uppercase font-bold tracking-wider">
                    {activeOrder.status === "printed" ? "Bill Printed (Awaiting Pay)" : "Active / Sent to Kitchen"}
                  </span>
                </div>
                <span className="text-[10px] opacity-70 font-semibold">#{activeOrder.id}</span>
              </div>

              {/* Items List Breakdown */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Ordered Items ({activeOrder.items.length})
                </h3>
                <div className="divide-y divide-zinc-850">
                  {activeOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center py-2.5 text-sm">
                      <div>
                        <span className="font-semibold text-white">{item.product_name}</span>
                        <span className="text-xs text-zinc-500 font-bold ml-2">x{item.quantity}</span>
                      </div>
                      <span className="font-bold text-zinc-350">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Merge Table Checks Section (if multiple active orders) */}
              {selectedSpot.orders && selectedSpot.orders.length > 1 && (
                <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400">
                      Merge Table Checks
                    </h4>
                    <span className="text-[9px] bg-orange-500/10 text-orange-400 border border-orange-500/20 px-1.5 py-0.5 rounded font-black">
                      {selectedSpot.orders.length} ACTIVE BILLS
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-normal">
                    Consolidate all {selectedSpot.orders.length} active customer groups of this table into a single unified check (Group 1).
                  </p>
                  <button
                    onClick={handleMergeAllSpotBills}
                    disabled={isSaving}
                    className="w-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 font-bold py-2.5 rounded-xl text-xs transition border border-orange-500/25 flex items-center justify-center gap-1.5"
                  >
                    <span>🥞</span> Merge All Bills into Single Check
                  </button>
                </div>
              )}

              {/* Linked Takeaways Section */}
              {linkedTakeaways.length > 0 && (
                <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400">
                      Linked Takeaways (Parcels)
                    </h4>
                    <span className="text-[9px] bg-orange-500/10 text-orange-400 border border-orange-500/20 px-1.5 py-0.5 rounded font-black">
                      {linkedTakeaways.length} PENDING
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-1">
                    {linkedTakeaways.map((tk) => (
                      <div key={tk.id} className="flex justify-between items-center text-xs py-1 border-b border-zinc-850/50 last:border-0">
                        <span className="text-zinc-400 font-medium">Parcel #{tk.id}</span>
                        <span className="font-bold text-white">₹{tk.total_amount}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => handleMergeBills(linkedTakeaways)}
                    className="w-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 font-bold py-2.5 rounded-xl text-xs transition border border-orange-500/25 flex items-center justify-center gap-1.5"
                  >
                    <span>🔗</span> Merge Takeaways into Single Bill
                  </button>
                </div>
              )}

              {/* Action Operations */}
              <div className="border-t border-zinc-800 pt-5 space-y-4">
                
                {/* Admin Only Discount Controls in Table Inspector */}
                {isAdmin && (
                  <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-850 space-y-3 mb-2">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400">
                        Apply Table Discount
                      </h4>
                      {inspectorAppliedDiscount > 0 && (
                        <span className="text-[10px] text-red-400 font-extrabold">
                          -₹{inspectorAppliedDiscount.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <div className="flex rounded-xl overflow-hidden border border-zinc-800 shrink-0 bg-zinc-900">
                        <button
                          type="button"
                          onClick={() => setDiscountType("flat")}
                          className={`px-3 py-1.5 text-xs font-bold transition ${discountType === "flat" ? "bg-orange-500 text-black" : "text-zinc-400 hover:text-white"}`}
                        >
                          ₹
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiscountType("percent")}
                          className={`px-3 py-1.5 text-xs font-bold transition ${discountType === "percent" ? "bg-orange-500 text-black" : "text-zinc-400 hover:text-white"}`}
                        >
                          %
                        </button>
                      </div>
                      <input
                        type="number"
                        min="0"
                        value={discountValue || ""}
                        onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                        placeholder={discountType === "flat" ? "Amount (e.g. 50)" : "Percentage (e.g. 10)"}
                        className="flex-1 bg-zinc-900 border border-zinc-800 text-white px-3 py-1.5 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold placeholder:text-zinc-650"
                      />
                    </div>
                  </div>
                )}

                {/* Total Billing Sum */}
                <div className="space-y-1.5">
                  {inspectorAppliedDiscount > 0 && (
                    <div className="flex justify-between items-baseline text-zinc-400 text-xs font-semibold">
                      <span>Subtotal</span>
                      <span>₹{inspectorSubtotal.toFixed(2)}</span>
                    </div>
                  )}
                  {inspectorAppliedDiscount > 0 && (
                    <div className="flex justify-between items-baseline text-red-400 text-xs font-semibold">
                      <span>Applied Discount</span>
                      <span>-₹{inspectorAppliedDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline text-white">
                    <span className="text-lg font-bold">Total Amount</span>
                    <span className="text-3xl font-black text-orange-400">
                      ₹{inspectorNetTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Edit Button (Worker & Admin) */}
                <button
                  onClick={() => navigate(`/billing?editOrderId=${activeOrder.id}`)}
                  className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3.5 rounded-xl text-sm transition border border-zinc-700 flex items-center justify-center gap-2"
                >
                  <ClipboardList size={16} />
                  Modify / Edit Order
                </button>

                {/* Add Another Order Button (Dine-In only) */}
                {selectedSpot.type === "Dine In" && (
                  <button
                    onClick={() => navigate(`/billing?table=${selectedSpot.key}&type=Dine In`)}
                    className="w-full bg-zinc-900 hover:bg-zinc-800 text-orange-400 font-bold py-3.5 rounded-xl text-sm transition border border-zinc-800 hover:border-orange-500/30 flex items-center justify-center gap-2"
                  >
                    <Plus size={16} />
                    Add Another Order to Table
                  </button>
                )}

                {/* Standalone Customer Rating Screen Button */}
                {activeOrder && (
                  <button
                    onClick={() => window.open(`/customer-rating/${activeOrder.id}`, "_blank")}
                    className="w-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 font-extrabold py-3.5 rounded-xl text-sm transition border border-orange-500/20 hover:border-orange-500/40 flex items-center justify-center gap-2"
                  >
                    <span>⭐</span> Open Customer Rating Window
                  </button>
                )}

                {/* Admin Only Operations */}
                {isAdmin ? (
                  <div className="space-y-4 pt-3 border-t border-zinc-800">
                    
                    {/* Print Receipt */}
                    <button
                      onClick={handlePrintBill}
                      disabled={isSaving}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl text-sm transition shadow-lg shadow-blue-600/10 flex items-center justify-center gap-2 border border-blue-500/20"
                    >
                      <Printer size={16} />
                      Print Receipt Bill
                    </button>

                    {/* Settle method selector */}
                    <div className="space-y-2">
                      <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">
                        Select Settle Method
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {["Cash", "UPI", "Card"].map((method) => (
                          <button
                            key={method}
                            type="button"
                            onClick={() => setPaymentMethod(method)}
                            className={`py-2.5 text-xs font-bold rounded-lg border transition ${
                              paymentMethod === method
                                ? "bg-orange-500 text-black border-orange-400"
                                : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:bg-zinc-850"
                            }`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Settle Payment button */}
                    <button
                      onClick={handleSettlePayment}
                      disabled={isSaving}
                      className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold py-4 rounded-xl text-sm transition shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2"
                    >
                      <CreditCard size={16} />
                      Settle & Settle Table
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-850 text-center">
                    <p className="text-[10px] text-zinc-550 leading-relaxed font-semibold">
                      🔒 Only administrators can print receipts and finalize bill payments.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-zinc-650 py-10 text-center">
              <Coffee size={48} className="text-zinc-750 mb-3" />
              <p className="text-sm font-bold text-zinc-400">Spot Inspector</p>
              <p className="text-xs text-zinc-650 mt-1 max-w-[200px] leading-relaxed">
                Select an engaged or printed table card to inspect items, edit quantities, print receipts, and settle billing payments.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* DYNAMIC RECEIPT PRINT PREVIEW (MODAL OVERLAY) */}
      {printModalOpen && printDetails && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 print:p-0 print:bg-white print:relative print:z-0">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col items-center print:border-0 print:p-0 print:bg-white print:shadow-none">
            <div className="print:hidden w-12 h-12 bg-green-500/10 text-green-400 rounded-full flex items-center justify-center mb-4 font-bold text-xl">
              ✓
            </div>
            <h2 className="print:hidden text-2xl font-bold text-center text-white mb-1">
              {printDetails.status === "completed" ? "Bill Settled & Paid!" : "Receipt Bill Printed!"}
            </h2>
            <p className="print:hidden text-xs text-zinc-400 text-center mb-5">Order #{printDetails.id} updated</p>

            {/* Receipt Box */}
            {(() => {
              const items = printDetails.items || [];
              const discount = parseFloat(printDetails.discount || 0);
              const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.price || 0) * parseFloat(item.quantity || item.qty || 0)), 0);
              const total = Math.max(0, subtotal - discount);
              const scale = subtotal > 0 ? total / subtotal : 1;

              let totalTaxable = 0;
              let totalTax = 0;
              let totalQty = 0;

              items.forEach((item) => {
                const qty = parseFloat(item.quantity || item.qty || 0);
                const price = parseFloat(item.price || 0);
                const itemTotal = qty * price;
                const itemTotalAfterDiscount = itemTotal * scale;
                
                const taxRate = parseFloat(item.tax_percentage || item.products?.tax_percentage || 5.0);
                const taxable = itemTotalAfterDiscount / (1 + taxRate / 100);
                const tax = itemTotalAfterDiscount - taxable;

                totalTaxable += taxable;
                totalTax += tax;
                totalQty += qty;
              });

              const cgst = totalTax / 2;
              const sgst = totalTax / 2;
              const totalToPay = total;

              return (
                <div className="print-area w-full bg-white text-black p-4 font-mono text-[10px] border border-zinc-200" style={{ maxWidth: '80mm', color: '#000' }}>
                  {/* Header */}
                  <div className="text-center border-b border-dashed border-black pb-2 mb-2">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-black">PERSIAN QURESHI MANDI</h3>
                    <p className="text-[9px] font-bold text-black">MC Road Perumbavoor, Kerala</p>
                    <p className="text-[9px] text-black">TEL : 9847221223</p>
                    <p className="text-[9px] font-bold text-black">GSTIN# : 32daypa5270b1zx</p>
                    <p className="text-[11px] font-extrabold uppercase tracking-widest mt-1 border-t border-dashed border-black pt-1 text-black">TAX INVOICE</p>
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-4 gap-x-1 border-b border-dashed border-black pb-2 mb-2 text-[9px] font-bold text-black">
                    <span>Date</span>
                    <span>Time</span>
                    <span>Terminal</span>
                    <span className="text-right">Inv#</span>
                    
                    <span className="font-mono">{formatDate(printDetails.created_at || printDetails.date || new Date()).dateStr}</span>
                    <span className="font-mono">{formatDate(printDetails.created_at || printDetails.date || new Date()).timeStr}</span>
                    <span>POS 1</span>
                    <span className="text-right font-mono">AA{printDetails.bill_no || printDetails.id}</span>
                    
                    <div className="col-span-4 mt-1 border-t border-zinc-200 pt-1 text-black">
                      <div className="flex justify-between">
                        <span>Customer : Walk-in Customer</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Order Type : {printDetails.order_type || printDetails.orderType}</span>
                        {(printDetails.table_number || printDetails.tableNo) && <span>Table : {printDetails.table_number || printDetails.tableNo}</span>}
                      </div>
                      <div className="flex justify-between">
                        <span>#KOT: AA{printDetails.id}</span>
                        <span>Payment: {printDetails.payment?.method || paymentMethod}</span>
                      </div>
                      {printDetails.notes && (
                        <div className="text-[9px] italic mt-0.5 text-zinc-650 text-black">
                          Note: {printDetails.notes}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Items Table */}
                  <div className="border-b border-dashed border-black pb-1 mb-2 text-black">
                    <div className="flex justify-between font-bold border-b border-black pb-1 mb-1 text-[9px]">
                      <span className="w-5">SL</span>
                      <span className="flex-1">ITEM</span>
                      <span className="w-8 text-right">QTY</span>
                      <span className="w-12 text-right">RATE</span>
                      <span className="w-10 text-right">GST%</span>
                      <span className="w-14 text-right">AMOUNT</span>
                    </div>
                    {items.map((item, idx) => (
                      <div key={idx} className="text-[9px] mb-1 text-black">
                        <div className="flex leading-tight">
                          <span className="w-5 font-bold">{idx + 1}</span>
                          <span className="flex-1 font-bold uppercase">{item.product_name || item.name}</span>
                        </div>
                        <div className="flex justify-between text-right font-mono pl-5 text-[9px]">
                          <span className="w-8 text-right">{parseFloat(item.quantity || item.qty || 0).toFixed(1)}</span>
                          <span className="w-12 text-right">{parseFloat(item.price || 0).toFixed(2)}</span>
                          <span className="w-10 text-right">{parseFloat(item.tax_percentage || item.products?.tax_percentage || 5.0).toFixed(1)}%</span>
                          <span className="w-14 text-right font-bold">{(parseFloat(item.quantity || item.qty || 0) * parseFloat(item.price || 0)).toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Totals Grid */}
                  <div className="border-b border-dashed border-black pb-2 mb-2 space-y-1 text-[9px] font-bold text-black">
                    <div className="flex justify-between">
                      <span>Total</span>
                      <span className="font-mono">₹{totalToPay.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-700">
                      <span>Taxable Amount</span>
                      <span className="font-mono">₹{totalTaxable.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-700">
                      <span>CGST</span>
                      <span className="font-mono">₹{cgst.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-700">
                      <span>SGST</span>
                      <span className="font-mono">₹{sgst.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Total To Pay (Grand Total) */}
                  <div className="border-b border-dashed border-black pb-2 mb-2 font-bold text-[11px] text-black">
                    <div className="flex justify-between">
                      <span>Total To Pay</span>
                      <span className="font-black font-mono">₹{totalToPay.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Footer details */}
                  <div className="flex justify-between text-[8px] font-bold text-black">
                    <div className="flex flex-col">
                      <span>User</span>
                      <span className="uppercase">{printDetails.employee_name || printDetails.employeeName || "PERSIAN"}</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span>TotalQty</span>
                      <span className="font-mono">{totalQty.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span>Date & Time</span>
                      <span className="font-mono">{formatDate(printDetails.created_at || printDetails.date || new Date()).dateTimeStr}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Customer Rating Star Selector */}
            <div className="print:hidden bg-zinc-950/60 p-4 rounded-2xl border border-zinc-850 my-4 w-full text-center">
              <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mb-2">
                Rate Waiter's Service: {printDetails.employee_name || printDetails.employeeName || "Server"}
              </p>
              <div className="flex justify-center gap-2.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleSaveRating(star)}
                    className="text-2xl transition hover:scale-125 focus:outline-none"
                  >
                    {ratingSelected >= star ? "⭐" : "☆"}
                  </button>
                ))}
              </div>
              {ratingSaved && (
                <p className="text-[10px] text-green-400 font-bold mt-2">✓ Thank you for your feedback!</p>
              )}
            </div>

            {/* Actions */}
            <div className="print:hidden mt-2 flex gap-3 w-full">
              <button
                onClick={() => window.print()}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-3 rounded-xl text-sm font-bold text-white transition flex items-center justify-center gap-1.5"
              >
                <Printer size={14} /> Re-Print
              </button>
              <button
                onClick={handleClosePrintModal}
                className="flex-1 bg-orange-500 hover:bg-orange-600 py-3 rounded-xl text-sm font-extrabold text-black transition"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default Dashboard
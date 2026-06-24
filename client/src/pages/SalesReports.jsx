import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import MainLayout from "../layout/mainlayout"
import api from "../api"
import {
  BarChart3,
  Calendar,
  Download,
  DollarSign,
  ShoppingBag,
  Percent,
  TrendingUp,
  Archive,
  ArrowRight,
  TrendingDown,
  RefreshCw,
  ChevronLeft,
  Trash2,
  Users,
  Award,
  Utensils,
} from "lucide-react"

function SalesReports() {
  const navigate = useNavigate()
  // Query parameters state
  const today = new Date().toISOString().split("T")[0]
  const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  
  const [startDate, setStartDate] = useState(oneMonthAgo)
  const [endDate, setEndDate] = useState(today)
  const [orderType, setOrderType] = useState("All")
  const [selectedCustomer, setSelectedCustomer] = useState("All")
  const [selectedEmployee, setSelectedEmployee] = useState("All")
  
  const [sales, setSales] = useState([])
  const [archives, setArchives] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("analytics") // "analytics", "transactions", "archives"
  const [editingSale, setEditingSale] = useState(null)
  const [newSaleDate, setNewSaleDate] = useState("")

  useEffect(() => {
    setSelectedCustomer("All")
    setSelectedEmployee("All")
    fetchReport()
    fetchArchives()
  }, [startDate, endDate, orderType])

  const fetchReport = async () => {
    setIsLoading(true)
    try {
      const res = await api.get("/dashboard/sales-report", {
        params: {
          startDate,
          endDate,
          orderType,
        },
      })
      if (res.data.success) {
        setSales(res.data.sales)
      }
    } catch (err) {
      console.error("Error fetching sales report:", err)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchArchives = async () => {
    try {
      const res = await api.get("/dashboard/archives")
      if (res.data.success) {
        setArchives(res.data.archives)
      }
    } catch (err) {
      console.error("Error fetching archives:", err)
    }
  }

  // Set month filter shortcut
  const handleMonthSelect = (monthOffset) => {
    const end = new Date()
    const start = new Date()
    start.setMonth(start.getMonth() - monthOffset)
    
    setStartDate(start.toISOString().split("T")[0])
    setEndDate(end.toISOString().split("T")[0])
  }

  // Date Formatter helper
  const formatDate = (dateString) => {
    if (!dateString) return "--"
    const d = new Date(dateString)
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const year = d.getFullYear()
    const hours = String(d.getHours()).padStart(2, "0")
    const minutes = String(d.getMinutes()).padStart(2, "0")
    const seconds = String(d.getSeconds()).padStart(2, "0")
    return `${day}-${month}-${year} ${hours}:${minutes}:${seconds}`
  }

  const handleDeleteBillClick = async (orderId, invoiceNo) => {
    if (!confirm(`Are you sure you want to permanently delete invoice #${invoiceNo}? This cannot be undone.`)) {
      return
    }

    try {
      const res = await api.delete(`/dashboard/bills/${orderId}`)
      if (res.data.success) {
        alert(res.data.message)
        fetchReport()
      }
    } catch (err) {
      console.error("Error deleting bill:", err)
      alert(err.response?.data?.message || "Failed to delete bill.")
    }
  }

  const handleEditDateClick = (sale) => {
    setEditingSale(sale)
    const dateObj = new Date(sale.date)
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    const hours = String(dateObj.getHours()).padStart(2, '0')
    const minutes = String(dateObj.getMinutes()).padStart(2, '0')
    setNewSaleDate(`${year}-${month}-${day}T${hours}:${minutes}`)
  }

  const handleUpdateDate = async () => {
    if (!editingSale || !newSaleDate) return
    try {
      const res = await api.patch(`/orders/${editingSale.id}/date`, {
        created_at: new Date(newSaleDate).toISOString()
      })
      if (res.data.success) {
        alert("Bill date/time updated successfully!")
        setEditingSale(null)
        fetchReport()
      }
    } catch (err) {
      console.error("Error updating order date:", err)
      alert(err.response?.data?.message || "Failed to update date.")
    }
  }

  // Filter and populate unique lists
  const uniqueCustomers = ["All", ...new Set((sales || []).map((s) => s?.customer).filter(Boolean))]
  const uniqueEmployees = ["All", ...new Set((sales || []).map((s) => s?.employee).filter(Boolean))]

  const displayedSales = (sales || []).filter((s) => {
    if (!s) return false
    const matchCustomer = selectedCustomer === "All" || s.customer === selectedCustomer
    const matchEmployee = selectedEmployee === "All" || s.employee === selectedEmployee
    return matchCustomer && matchEmployee
  })

  // Calculations for KPIs & Totals
  const totalGross = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.grossSale) || 0), 0)
  const totalItemDiscount = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.itemDiscount) || 0), 0)
  const totalBillDiscount = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.billDiscount) || 0), 0)
  const totalPromotionalDiscount = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.promotionalDiscount) || 0), 0)
  const totalCost = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.cost) || 0), 0)
  const totalCGST = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.cgst) || 0), 0)
  const totalSGST = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.sgst) || 0), 0)
  const totalCess = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.cess) || 0), 0)
  const totalTaxable = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.taxableAmount) || 0), 0)
  const totalCharges = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.charges) || 0), 0)
  const totalTip = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.tip) || 0), 0)
  const totalGrand = displayedSales.reduce((sum, s) => sum + (parseFloat(s?.grand) || 0), 0)
  const totalOrders = displayedSales.length

  // Calculations for charts
  // 1. Daily Sales Trend (bar chart)
  const getDailySalesData = () => {
    const dailyMap = {}
    displayedSales.forEach((s) => {
      if (!s || !s.date) return
      const dateKey = new Date(s.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + (parseFloat(s.grand) || 0)
    })

    return Object.keys(dailyMap)
      .map((day) => ({ day, sales: dailyMap[day] || 0 }))
      .reverse() // Sort chronological-ish depending on sorting of sales
      .slice(-15) // Keep last 15 days in selection to prevent cluttering
  }

  const dailySalesData = getDailySalesData()
  const maxDailySales = dailySalesData.reduce((max, d) => Math.max(max, d.sales || 0), 0)

  // Payment Methods Share
  const getPaymentMethodData = () => {
    let cash = 0, upi = 0, card = 0
    displayedSales.forEach((s) => {
      if (!s) return
      const method = (s.paymentMethod || "Cash").toLowerCase()
      const amt = parseFloat(s.grand) || 0
      if (method === "cash") cash += amt
      else if (method === "upi") upi += amt
      else if (method === "card") card += amt
    })
    const total = cash + upi + card
    return {
      cash,
      upi,
      card,
      total,
      cashPct: total > 0 ? ((cash / total) * 100).toFixed(1) : 0,
      upiPct: total > 0 ? ((upi / total) * 100).toFixed(1) : 0,
      cardPct: total > 0 ? ((card / total) * 100).toFixed(1) : 0,
    }
  }
  const paymentMethodData = getPaymentMethodData()

  const getDonutSegments = () => {
    const { cashPct, upiPct, cardPct, total } = paymentMethodData;
    if (total === 0) {
      return [{ stroke: "#3f3f46", strokeDasharray: "219.9 219.9", strokeDashoffset: "0", label: "No Data" }];
    }
    const segments = [];
    let accumulatedPercent = 0;
    
    if (parseFloat(upiPct) > 0) {
      const share = (parseFloat(upiPct) / 100) * 219.9;
      segments.push({
        stroke: "#f97316",
        strokeDasharray: `${share} 219.9`,
        strokeDashoffset: `${-accumulatedPercent * 2.199}`,
        label: `UPI: ${upiPct}%`
      });
      accumulatedPercent += parseFloat(upiPct);
    }
    if (parseFloat(cashPct) > 0) {
      const share = (parseFloat(cashPct) / 100) * 219.9;
      segments.push({
        stroke: "#10b981",
        strokeDasharray: `${share} 219.9`,
        strokeDashoffset: `${-accumulatedPercent * 2.199}`,
        label: `Cash: ${cashPct}%`
      });
      accumulatedPercent += parseFloat(cashPct);
    }
    if (parseFloat(cardPct) > 0) {
      const share = (parseFloat(cardPct) / 100) * 219.9;
      segments.push({
        stroke: "#06b6d4",
        strokeDasharray: `${share} 219.9`,
        strokeDashoffset: `${-accumulatedPercent * 2.199}`,
        label: `Card: ${cardPct}%`
      });
    }
    return segments;
  };

  // Hourly frequencies
  const getHourlySalesData = () => {
    const slots = {
      "Morning (8am-12pm)": 0,
      "Lunch Rush (12pm-3pm)": 0,
      "Afternoon (3pm-6pm)": 0,
      "Dinner Rush (6pm-10pm)": 0,
      "Late Night (10pm-12am)": 0,
    }
    displayedSales.forEach((s) => {
      if (!s || !s.date) return
      const date = new Date(s.date)
      const hour = date.getHours()
      if (hour >= 8 && hour < 12) slots["Morning (8am-12pm)"]++
      else if (hour >= 12 && hour < 15) slots["Lunch Rush (12pm-3pm)"]++
      else if (hour >= 15 && hour < 18) slots["Afternoon (3pm-6pm)"]++
      else if (hour >= 18 && hour < 22) slots["Dinner Rush (6pm-10pm)"]++
      else slots["Late Night (10pm-12am)"]++
    })
    return Object.keys(slots).map(slot => ({ slot, count: slots[slot] }))
  }
  const hourlySalesData = getHourlySalesData()
  const maxHourlyCount = hourlySalesData.reduce((max, h) => Math.max(max, h.count || 0), 0)

  const getTopSoldItemsData = () => {
    const itemMap = {}
    displayedSales.forEach((s) => {
      if (!s) return
      const items = s.items || []
      items.forEach((item) => {
        if (!item) return
        const name = item.product_name || item.products?.name || "Unknown Item"
        const qty = item.quantity || item.qty || 0
        itemMap[name] = (itemMap[name] || 0) + qty
      })
    })

    return Object.keys(itemMap)
      .map((name) => ({ name, quantity: itemMap[name] || 0 }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)
  }

  const topSoldItemsData = getTopSoldItemsData()
  const maxItemQty = topSoldItemsData.reduce((max, item) => Math.max(max, item.quantity || 0), 0)

  const renderTopSoldItemsChart = () => {
    if (topSoldItemsData.length === 0) {
      return (
        <div className="flex-1 flex items-center justify-center text-zinc-650 text-xs font-semibold">
          No item sales records to plot.
        </div>
      );
    }

    const width = 500;
    const height = 180;
    const paddingLeft = 40;
    const paddingRight = 15;
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const barWidth = Math.min(40, (chartWidth / topSoldItemsData.length) * 0.5);
    const spacing = (chartWidth - barWidth * topSoldItemsData.length) / (topSoldItemsData.length + 1);

    return (
      <div className="relative flex-1 w-full h-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingTop + chartHeight - (ratio * chartHeight);
            const val = ratio * maxItemQty;
            return (
              <g key={idx}>
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={width - paddingRight} 
                  y2={y} 
                  stroke="#27272a" 
                  strokeWidth="1" 
                  strokeDasharray="4 4" 
                />
                <text 
                  x={paddingLeft - 8} 
                  y={y + 3} 
                  fill="#71717a" 
                  fontSize="8" 
                  fontWeight="bold"
                  textAnchor="end"
                >
                  {val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {topSoldItemsData.map((item, i) => {
            const x = paddingLeft + spacing + i * (barWidth + spacing);
            const barHeight = maxItemQty > 0 ? (item.quantity / maxItemQty) * chartHeight : 0;
            const y = paddingTop + chartHeight - barHeight;

            return (
              <g key={i} className="group cursor-pointer">
                {/* Visual Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  fill="url(#barGradient)"
                  rx="4"
                  className="transition-all duration-300 hover:fill-emerald-400"
                />
                {/* Label text (truncated) */}
                <text
                  x={x + barWidth / 2}
                  y={height - 10}
                  fill="#71717a"
                  fontSize="8"
                  fontWeight="black"
                  textAnchor="middle"
                >
                  {item.name.length > 8 ? `${item.name.slice(0, 7)}...` : item.name}
                </text>
                {/* Tooltip Overlay */}
                <foreignObject
                  x={Math.max(x + barWidth / 2 - 60, 5)}
                  y={y - 45}
                  width="120"
                  height="40"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  <div className="bg-zinc-950/95 border border-zinc-800 text-[9px] text-white px-2 py-1 rounded shadow-xl font-mono text-center">
                    <div className="font-extrabold text-[8px] text-zinc-500 uppercase">{item.name}</div>
                    <div className="font-black text-emerald-400">{item.quantity} units</div>
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // 2. Category Performance
  const getCategorySalesData = () => {
    const catMap = {}
    displayedSales.forEach((s) => {
      if (!s) return
      const items = s.items || []
      items.forEach((item) => {
        if (!item) return
        const category = item.products?.category || "General"
        const qty = item.quantity || item.qty || 0
        const price = parseFloat(item.price || 0)
        catMap[category] = (catMap[category] || 0) + qty * price
      })
    })

    return Object.keys(catMap)
      .map((category) => ({ category, sales: catMap[category] || 0 }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5) // Top 5 categories
  }

  const categorySalesData = getCategorySalesData()
  const maxCategorySales = categorySalesData.reduce((max, c) => Math.max(max, c.sales), 0)

  // 3. Order Type Share
  const dineInSales = displayedSales.filter((s) => s.orderType === "Dine In").reduce((sum, s) => sum + s.grossSale, 0)
  const takeawaySales = displayedSales.filter((s) => s.orderType === "Takeaway").reduce((sum, s) => sum + s.grossSale, 0)
  const dineInPct = totalGross > 0 ? ((dineInSales / totalGross) * 100).toFixed(1) : 0
  const takeawayPct = totalGross > 0 ? ((takeawaySales / totalGross) * 100).toFixed(1) : 0

  // 4. Staff Performance Leaderboard
  const getStaffLeaderboardData = () => {
    const staffMap = {}
    displayedSales.forEach((s) => {
      const name = s.employee || "General Staff"
      staffMap[name] = (staffMap[name] || 0) + s.grand
    })
    return Object.keys(staffMap)
      .map((name) => ({ name, sales: staffMap[name] }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5)
  }
  const staffLeaderboardData = getStaffLeaderboardData()
  const maxStaffSales = staffLeaderboardData.reduce((max, s) => Math.max(max, s.sales), 0)

  // Export Grid as CSV
  const handleExportCSV = () => {
    if (displayedSales.length === 0) {
      alert("No data available to export!")
      return
    }
    const headers = [
      "Invoice #",
      "Customer",
      "Mobile",
      "Date",
      "Cashier",
      "Gross Sale",
      "Item Discount",
      "Bill Discount",
      "Promotional Discount",
      "Cost",
      "CGST",
      "SGST",
      "CESS",
      "Taxable Amount",
      "Charges",
      "Tip",
      "Grand",
    ]

    const rows = displayedSales.map((s) => [
      s.invoiceNo,
      `"${s.customer}"`,
      `"${s.mobile}"`,
      `"${formatDate(s.date)}"`,
      `"${s.employee}"`,
      s.grossSale.toFixed(2),
      s.itemDiscount.toFixed(2),
      s.billDiscount.toFixed(2),
      s.promotionalDiscount.toFixed(2),
      s.cost.toFixed(2),
      s.cgst.toFixed(2),
      s.sgst.toFixed(2),
      s.cess.toFixed(2),
      s.taxableAmount.toFixed(2),
      s.charges.toFixed(2),
      s.tip.toFixed(2),
      s.grand.toFixed(2),
    ])

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute(
      "download",
      `sales_report_${startDate}_to_${endDate}.csv`
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Shift Archives Download JSON / CSV
  const downloadJSON = (archive) => {
    try {
      const orders = JSON.parse(archive.bills_json)
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(orders, null, 2))
      const downloadAnchor = document.createElement("a")
      downloadAnchor.setAttribute("href", dataStr)
      const formattedDate = new Date(archive.date).toISOString().split("T")[0]
      downloadAnchor.setAttribute("download", `bills_archive_${formattedDate}.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
    } catch (err) {
      console.error("Error parsing JSON for download:", err)
      alert("Error generating download file.")
    }
  }

  const downloadCSV = (archive) => {
    try {
      const orders = JSON.parse(archive.bills_json)
      const headers = ["Order ID", "Date", "Table", "Type", "Status", "Total Amount", "Payments", "Items Purchased"]
      
      const rows = orders.map((order) => {
        const date = new Date(order.created_at).toLocaleString()
        const tbl = order.table_number || "N/A"
        const type = order.order_type
        const status = order.status
        const total = order.total_amount
        const payments = order.payments?.map((p) => `${p.payment_method} (₹${p.amount})`).join(" | ") || "N/A"
        const items = order.order_items?.map((item) => `${item.products?.name || "Item"} (x${item.quantity})`).join(", ") || "N/A"
        
        return [
          order.id,
          `"${date}"`,
          `"${tbl}"`,
          `"${type}"`,
          `"${status}"`,
          total,
          `"${payments}"`,
          `"${items}"`,
        ]
      })

      const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n")
      const encodedUri = encodeURI(csvContent)
      const downloadAnchor = document.createElement("a")
      downloadAnchor.setAttribute("href", encodedUri)
      const formattedDate = new Date(archive.date).toISOString().split("T")[0]
      downloadAnchor.setAttribute("download", `bills_archive_${formattedDate}.csv`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
    } catch (err) {
      console.error("Error generating CSV for download:", err)
      alert("Error generating download file.")
    }
  }

  const handleDeleteArchive = async (archiveId) => {
    if (!confirm("Are you sure you want to permanently delete this daily shift archive snapshot? This will remove all its historical sales statistics.")) {
      return
    }

    try {
      const res = await api.delete(`/dashboard/archives/${archiveId}`)
      if (res.data.success) {
        alert(res.data.message)
        fetchReport() // Reload reports
        fetchArchives() // Reload archives list
      }
    } catch (err) {
      console.error("Error deleting archive:", err)
      alert(err.response?.data?.message || "Failed to delete archive.")
    }
  }

  const renderLineChart = () => {
    if (dailySalesData.length < 2) {
      return (
        <div className="flex-1 flex items-center justify-center text-zinc-600 text-xs font-semibold">
          Not enough historical records (need at least 2 days) to plot a trend line.
        </div>
      );
    }

    const width = 500;
    const height = 180;
    const paddingLeft = 45;
    const paddingRight = 15;
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    // Map coordinates
    const points = dailySalesData.map((d, i) => {
      const x = paddingLeft + (i * (chartWidth / (dailySalesData.length - 1)));
      const y = paddingTop + chartHeight - (maxDailySales > 0 ? (d.sales / maxDailySales) * chartHeight : 0);
      return { x, y, sales: d.sales, label: d.day };
    });

    // Create Path commands
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(" ");
    
    // Create Area Path commands (for gradient fill)
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z`;

    return (
      <div className="relative flex-1 w-full h-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingTop + chartHeight - (ratio * chartHeight);
            const val = ratio * maxDailySales;
            return (
              <g key={idx}>
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={width - paddingRight} 
                  y2={y} 
                  stroke="#27272a" 
                  strokeWidth="1" 
                  strokeDasharray="4 4" 
                />
                <text 
                  x={paddingLeft - 8} 
                  y={y + 3} 
                  fill="#71717a" 
                  fontSize="8" 
                  fontWeight="bold"
                  textAnchor="end"
                >
                  ₹{val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Gradient area under line */}
          <path d={areaPath} fill="url(#chartGradient)" />

          {/* Trend Line */}
          <path 
            d={linePath} 
            fill="none" 
            stroke="url(#lineGradient)" 
            strokeWidth="3" 
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((p, i) => (
            <g key={i} className="group cursor-pointer">
              <circle 
                cx={p.x} 
                cy={p.y} 
                r="4.5" 
                fill="#18181b" 
                stroke="#f97316" 
                strokeWidth="2.5" 
                className="transition-all duration-250 hover:r-6 hover:fill-white"
              />
              {/* Invisible larger hover target */}
              <circle 
                cx={p.x} 
                cy={p.y} 
                r="12" 
                fill="transparent" 
              />
              {/* Tooltip Overlay */}
              <foreignObject
                x={Math.max(p.x - 60, 5)}
                y={p.y - 45}
                width="120"
                height="40"
                className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              >
                <div className="bg-zinc-950/95 border border-zinc-800 text-[9px] text-white px-2 py-1 rounded shadow-xl font-mono text-center">
                  <div className="font-extrabold text-[8px] text-zinc-500 uppercase">{p.label}</div>
                  <div className="font-black text-orange-400">₹{p.sales.toLocaleString()}</div>
                </div>
              </foreignObject>
            </g>
          ))}

          {/* X axis labels */}
          {points.map((p, i) => {
            if (points.length > 8 && i % 2 !== 0) return null;
            return (
              <text 
                key={i}
                x={p.x} 
                y={height - 10} 
                fill="#52525b" 
                fontSize="8" 
                fontWeight="black"
                textAnchor="middle"
              >
                {p.label.split(" ")[1]}
              </text>
            );
          })}
        </svg>
      </div>
    );
  };

  const renderHourlyHeatmap = () => {
    if (sales.length === 0) {
      return (
        <div className="py-10 text-center text-zinc-600 text-xs font-semibold">
          No transaction history to plot rush periods.
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {hourlySalesData.map((h, i) => {
          const pct = maxHourlyCount > 0 ? (h.count / maxHourlyCount) * 100 : 0;
          let heatColor = "from-cyan-500 to-blue-500 shadow-blue-500/10";
          if (pct > 65) {
            heatColor = "from-red-500 to-orange-500 shadow-red-500/10";
          } else if (pct > 30) {
            heatColor = "from-orange-500 to-amber-500 shadow-orange-500/10";
          }
          return (
            <div key={i} className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-300 font-bold">{h.slot}</span>
                <span className="text-zinc-400 font-extrabold">{h.count} orders</span>
              </div>
              <div className="h-3.5 bg-zinc-950 border border-zinc-850 rounded-xl overflow-hidden relative">
                <div 
                  className={`h-full bg-gradient-to-r rounded-xl transition-all duration-500 shadow-inner ${heatColor}`}
                  style={{ width: `${Math.max(pct, 2)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <MainLayout>
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
        <div>
          <button
            onClick={() => navigate("/backoffice")}
            className="text-xs font-bold text-orange-400 hover:text-orange-300 transition flex items-center gap-1 mb-2"
          >
            <ChevronLeft size={14} /> Back to Backoffice
          </button>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            Sales Reports & Analytics
          </h1>
          <p className="text-zinc-400 mt-1">Free-form billing audits, date-range reports & shop performance statistics</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleMonthSelect(1)}
            className="px-3.5 py-2 text-xs font-bold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-850 transition rounded-xl"
          >
            Last Month
          </button>
          <button
            onClick={() => handleMonthSelect(3)}
            className="px-3.5 py-2 text-xs font-bold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-855 transition rounded-xl"
          >
            Last 3 Months
          </button>
          <button
            onClick={fetchReport}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl text-xs font-bold border border-zinc-700 transition flex items-center gap-1.5"
          >
            <RefreshCw size={13} />
            Reload
          </button>
        </div>
      </div>

      {/* FILTER CONTROL SHEET */}
      <div className="bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl mb-6 grid grid-cols-1 sm:grid-cols-5 gap-4 items-end">
        <div>
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Start Date</label>
          <div className="relative">
            <Calendar size={14} className="absolute left-3.5 top-3.5 text-zinc-500" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">End Date</label>
          <div className="relative">
            <Calendar size={14} className="absolute left-3.5 top-3.5 text-zinc-500" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Order Type</label>
          <select
            value={orderType}
            onChange={(e) => setOrderType(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
          >
            <option value="All">All Transactions</option>
            <option value="Dine In">Dine-In Only</option>
            <option value="Takeaway">Takeaway Only</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Customer</label>
          <select
            value={selectedCustomer}
            onChange={(e) => setSelectedCustomer(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
          >
            {uniqueCustomers.map((cust, idx) => (
              <option key={idx} value={cust}>{cust}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Cashier / Employee</label>
          <select
            value={selectedEmployee}
            onChange={(e) => setSelectedEmployee(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
          >
            {uniqueEmployees.map((emp, idx) => (
              <option key={idx} value={emp}>{emp}</option>
            ))}
          </select>
        </div>
      </div>

      {/* TABS SELECTOR */}
      <div className="flex gap-2 mb-6 border-b border-zinc-850 pb-3">
        {[
          { id: "analytics", label: "📊 Analytics & Graphs" },
          { id: "transactions", label: `🧾 Monthly sales grid (${displayedSales.length})` },
          { id: "archives", label: `📦 Shift Archives (${archives.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 rounded-xl text-xs font-bold border transition ${
              activeTab === tab.id
                ? "bg-orange-500 text-black border-orange-400"
                : "bg-zinc-900 text-zinc-400 border-zinc-850 hover:bg-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-[45vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-xs font-semibold">Compiling records...</p>
          </div>
        </div>
      ) : (
        <div>
          {/* TAB 1: ANALYTICS & GRAPHS */}
          {activeTab === "analytics" && (
            <div className="space-y-6">
              {/* KPIs Row */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: "Gross Sales", val: `₹${totalGross.toFixed(2)}`, color: "text-zinc-300" },
                  { label: "Bill Discount", val: `₹${totalBillDiscount.toFixed(2)}`, color: "text-red-400" },
                  { label: "Taxable Amount", val: `₹${totalTaxable.toFixed(2)}`, color: "text-zinc-400" },
                  { label: "Total Tax (5%)", val: `₹${(totalCGST + totalSGST).toFixed(2)}`, color: "text-orange-400" },
                  { label: "Net Grand Total", val: `₹${totalGrand.toFixed(2)}`, color: "text-white font-extrabold" },
                  { label: "Orders Count", val: totalOrders, color: "text-blue-400" },
                ].map((kpi, idx) => (
                  <div key={idx} className="bg-zinc-900/50 border border-zinc-850 rounded-2xl p-5">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">
                      {kpi.label}
                    </span>
                    <p className={`text-2xl font-black ${kpi.color}`}>{kpi.val}</p>
                  </div>
                ))}
              </div>

              {/* GRAPHS SECTION */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 1. Daily Sales Trend */}
                <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl flex flex-col h-80">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4 flex items-center gap-1.5">
                    <TrendingUp size={16} className="text-orange-500" />
                    Daily Revenue Trend (Line Graph)
                  </h3>
                  {renderLineChart()}
                </div>

                {/* 2. Payment Methods Share */}
                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl flex flex-col justify-between h-80">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-2">
                    <Percent size={15} className="text-blue-400" />
                    Payment Methods Share
                  </h3>

                  {paymentMethodData.total === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-zinc-600 text-xs font-semibold">
                      No transaction payments recorded.
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center gap-6 py-2">
                      <div className="relative w-28 h-28 flex items-center justify-center">
                        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                          {getDonutSegments().map((seg, idx) => (
                            <circle
                              key={idx}
                              cx="50"
                              cy="50"
                              r="35"
                              fill="transparent"
                              stroke={seg.stroke}
                              strokeWidth="14"
                              strokeDasharray={seg.strokeDasharray}
                              strokeDashoffset={seg.strokeDashoffset}
                              className="transition-all duration-300"
                            />
                          ))}
                        </svg>
                        <div className="absolute text-center">
                          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block leading-none">Total</span>
                          <span className="text-xs font-black text-white">₹{paymentMethodData.total.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {[
                          { label: "UPI", color: "bg-orange-500", val: paymentMethodData.upi, pct: paymentMethodData.upiPct },
                          { label: "Cash", color: "bg-emerald-500", val: paymentMethodData.cash, pct: paymentMethodData.cashPct },
                          { label: "Card", color: "bg-cyan-500", val: paymentMethodData.card, pct: paymentMethodData.cardPct },
                        ].map((leg, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-md ${leg.color} shrink-0`} />
                            <div className="leading-tight">
                              <p className="text-[10px] font-black text-white">{leg.label} ({leg.pct}%)</p>
                              <p className="text-[9px] text-zinc-500 font-bold">₹{leg.val.toFixed(0)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-zinc-850 pt-2.5 text-[10px] text-zinc-550 text-center font-bold uppercase tracking-wide">
                    UPI vs Cash vs Card Splits
                  </div>
                </div>
              </div>

              {/* 3. Category Breakdown, Hourly Heatmap & Top Sold Items Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-5 flex items-center gap-1.5">
                    <BarChart3 size={15} className="text-orange-500" />
                    Top 5 Product Categories by Revenue
                  </h3>
                  
                  {categorySalesData.length === 0 ? (
                    <div className="py-10 text-center text-zinc-600 text-xs font-bold">
                      No item performance data available.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {categorySalesData.map((c, i) => {
                        const wPct = maxCategorySales > 0 ? (c.sales / maxCategorySales) * 100 : 0
                        return (
                          <div key={i} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-white">{c.category}</span>
                              <span className="text-orange-400 font-extrabold">₹{c.sales.toFixed(2)}</span>
                            </div>
                            <div className="h-2.5 bg-zinc-950 border border-zinc-850 rounded-lg overflow-hidden">
                              <div 
                                className="h-full bg-orange-500 rounded-lg"
                                style={{ width: `${wPct}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-5 flex items-center gap-1.5">
                    <BarChart3 size={15} className="text-orange-500" />
                    Peak Business Rush Hours
                  </h3>
                  {renderHourlyHeatmap()}
                </div>

                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl flex flex-col h-80 justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4 flex items-center gap-1.5">
                    <BarChart3 size={15} className="text-green-500" />
                    Top 5 Sold Items (by Qty)
                  </h3>
                  {renderTopSoldItemsChart()}
                </div>
              </div>

              {/* 4. Order Type Share & Staff Sales Leaderboard */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                {/* Dine-In vs Takeaway Order Type Share */}
                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-5 flex items-center gap-1.5">
                      <ShoppingBag size={15} className="text-blue-400" />
                      Dine-In vs Takeaway Revenue Share
                    </h3>

                    {totalGross === 0 ? (
                      <div className="py-10 text-center text-zinc-600 text-xs font-semibold">
                        No transactions recorded for order types.
                      </div>
                    ) : (
                      <div className="space-y-6 py-4">
                        {/* Dine In Bar */}
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs font-semibold">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                              <span className="text-white">Dine-In Services</span>
                            </div>
                            <span className="text-cyan-400 font-extrabold">{dineInPct}% (₹{dineInSales.toFixed(2)})</span>
                          </div>
                          <div className="h-3 bg-zinc-950 border border-zinc-850 rounded-lg overflow-hidden">
                            <div 
                              className="h-full bg-cyan-500 rounded-lg transition-all duration-500"
                              style={{ width: `${dineInPct}%` }}
                            />
                          </div>
                        </div>

                        {/* Takeaway Bar */}
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs font-semibold">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                              <span className="text-white">Takeaway / Parcels</span>
                            </div>
                            <span className="text-orange-400 font-extrabold">{takeawayPct}% (₹{takeawaySales.toFixed(2)})</span>
                          </div>
                          <div className="h-3 bg-zinc-950 border border-zinc-850 rounded-lg overflow-hidden">
                            <div 
                              className="h-full bg-orange-500 rounded-lg transition-all duration-500"
                              style={{ width: `${takeawayPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-zinc-850 pt-2.5 text-[10px] text-zinc-550 text-center font-bold uppercase tracking-wide">
                    Sales breakdown by service channel
                  </div>
                </div>

                {/* Staff Sales Leaderboard */}
                <div className="bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-5 flex items-center gap-1.5">
                      <Award size={15} className="text-amber-500" />
                      Employee & Cashier Leaderboard
                    </h3>

                    {staffLeaderboardData.length === 0 ? (
                      <div className="py-10 text-center text-zinc-650 text-xs font-semibold">
                        No cashier or staff transaction performance.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {staffLeaderboardData.map((staff, idx) => {
                          const wPct = maxStaffSales > 0 ? (staff.sales / maxStaffSales) * 100 : 0
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex justify-between text-xs font-semibold">
                                <span className="text-white flex items-center gap-1.5">
                                  <span className="text-[10px] bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-400 font-mono">#{idx+1}</span>
                                  {staff.name}
                                </span>
                                <span className="text-amber-400 font-extrabold">₹{staff.sales.toFixed(2)}</span>
                              </div>
                              <div className="h-2.5 bg-zinc-950 border border-zinc-850 rounded-lg overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-lg transition-all duration-500"
                                  style={{ width: `${wPct}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  <div className="border-t border-zinc-850 pt-2.5 text-[10px] text-zinc-550 text-center font-bold uppercase tracking-wide">
                    Top performing cashiers by collected revenue
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DETAILED SALES REPORT GRID */}
          {activeTab === "transactions" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-bold text-white">Auditable Transaction Grid</h3>
                <button
                  onClick={handleExportCSV}
                  className="bg-orange-500 hover:bg-orange-600 text-black font-extrabold px-4 py-2.5 rounded-xl text-xs transition flex items-center gap-1.5 shadow-lg shadow-orange-500/10"
                >
                  <Download size={13} />
                  Export to CSV
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-zinc-800 max-h-[60vh]">
                <table className="w-full text-left text-xs min-w-[1700px] relative">
                  <thead className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-10">
                    <tr>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider">Invoice #</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider">Customer</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider">Mobile</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider">Date</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider">Cashier</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Gross Sale</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Item Discount</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Bill Discount</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Prom. Discount</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Cost</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">CGST (2.5%)</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">SGST (2.5%)</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">CESS</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Taxable Amt</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Charges</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Tip</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-right">Grand</th>
                      <th className="p-3.5 font-bold text-zinc-400 uppercase tracking-wider text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-850">
                    {displayedSales.length === 0 ? (
                      <tr>
                        <td colSpan="18" className="p-8 text-center text-zinc-550 text-xs font-semibold uppercase tracking-wider">
                          No transactions found in selected parameters.
                        </td>
                      </tr>
                    ) : (
                      displayedSales.map((sale, idx) => (
                        <tr key={idx} className="hover:bg-zinc-800/20 transition">
                          <td className="p-3 font-bold text-white tracking-widest">{sale.invoiceNo}</td>
                          <td className="p-3 font-medium text-zinc-300">{sale.customer}</td>
                          <td className="p-3 font-medium text-zinc-400">{sale.mobile}</td>
                          <td className="p-3 font-medium text-zinc-400 whitespace-nowrap">{formatDate(sale.date)}</td>
                          <td className="p-3 font-semibold text-orange-400 uppercase tracking-wider">{sale.employee}</td>
                          <td className="p-3 text-right font-semibold text-white">₹{sale.grossSale.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">₹{sale.itemDiscount.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600 font-bold text-red-400">₹{sale.billDiscount.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">₹{sale.promotionalDiscount.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">₹{sale.cost.toFixed(2)}</td>
                          <td className="p-3 text-right font-medium text-orange-400">₹{sale.cgst.toFixed(2)}</td>
                          <td className="p-3 text-right font-medium text-orange-400">₹{sale.sgst.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">{sale.cess.toFixed(0)}</td>
                          <td className="p-3 text-right font-semibold text-zinc-300">₹{sale.taxableAmount.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">₹{sale.charges.toFixed(2)}</td>
                          <td className="p-3 text-right text-zinc-600">₹{sale.tip.toFixed(2)}</td>
                          <td className="p-3 text-right font-black text-orange-500">₹{sale.grand.toFixed(2)}</td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleEditDateClick(sale)}
                                className="bg-zinc-800 hover:bg-blue-500 hover:text-white font-bold px-2.5 py-1 rounded-xl text-[10px] transition border border-zinc-700 hover:border-blue-400 flex items-center justify-center"
                                title="Edit Order Date/Time"
                              >
                                Date
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {displayedSales.length > 0 && (
                    <tfoot className="bg-zinc-950 font-black border-t border-zinc-800 sticky bottom-0 text-white">
                      <tr>
                        <td colSpan="5" className="p-4 uppercase tracking-wider text-zinc-400 font-bold text-center">Totals</td>
                        <td className="p-4 text-right">₹{totalGross.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">₹{totalItemDiscount.toFixed(2)}</td>
                        <td className="p-4 text-right text-red-400">₹{totalBillDiscount.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">₹{totalPromotionalDiscount.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">₹{totalCost.toFixed(2)}</td>
                        <td className="p-4 text-right text-orange-400">₹{totalCGST.toFixed(2)}</td>
                        <td className="p-4 text-right text-orange-400">₹{totalSGST.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">{totalCess.toFixed(0)}</td>
                        <td className="p-4 text-right text-zinc-300">₹{totalTaxable.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">₹{totalCharges.toFixed(2)}</td>
                        <td className="p-4 text-right text-zinc-550">₹{totalTip.toFixed(2)}</td>
                        <td className="p-4 text-right text-orange-500">₹{totalGrand.toFixed(2)}</td>
                        <td className="p-4"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: SHIFT ARCHIVES snaps */}
          {activeTab === "archives" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-white">Archived Closed Shifts</h3>
                <p className="text-xs text-zinc-500 mt-1">Shift snaps are persisted indefinitely for long-term historical records.</p>
              </div>

              {archives.length === 0 ? (
                <div className="bg-zinc-900/20 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-500 text-sm font-semibold">
                  No daily snapshots archived yet. Stop shift and close the register to create daily files.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-zinc-800">
                  <table className="w-full text-left text-xs min-w-[500px]">
                    <thead className="bg-zinc-900 border-b border-zinc-800">
                      <tr>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Date</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Total Orders</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Total Revenue</th>
                        <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {archives.map((archive) => (
                        <tr key={archive.id} className="hover:bg-zinc-800/30 transition">
                          <td className="p-4 font-bold text-white">
                            {new Date(archive.date).toLocaleDateString(undefined, {
                              weekday: "short",
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </td>
                          <td className="p-4 text-center font-bold text-zinc-300">{archive.total_orders}</td>
                          <td className="p-4 text-right font-black text-orange-400">
                            ₹{parseFloat(archive.total_amount).toFixed(2)}
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => downloadJSON(archive)}
                                className="bg-zinc-850 hover:bg-zinc-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition border border-zinc-750 hover:border-zinc-700 flex items-center gap-1.5"
                              >
                                <Download size={12} />
                                JSON
                              </button>
                              <button
                                onClick={() => downloadCSV(archive)}
                                className="bg-zinc-850 hover:bg-zinc-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition border border-zinc-750 hover:border-zinc-700 flex items-center gap-1.5"
                              >
                                <Download size={12} />
                                CSV
                              </button>
                              <button
                                onClick={() => handleDeleteArchive(archive.id)}
                                className="bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white p-2 rounded-lg transition border border-red-500/20"
                                title="Delete Archive Snapshot"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EDIT DATE MODAL */}
      {editingSale && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-2">Edit Bill Date & Time</h2>
            <p className="text-xs text-zinc-400 mb-4">
              Updating date/time for invoice <strong className="text-orange-400 font-bold">{editingSale.invoiceNo}</strong>.
            </p>
            <div className="mb-4">
              <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1.5">New Date & Time</label>
              <input
                type="datetime-local"
                value={newSaleDate}
                onChange={(e) => setNewSaleDate(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-850 p-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-2.5 rounded-xl text-xs font-bold text-white transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdateDate}
                className="flex-1 bg-orange-500 hover:bg-orange-600 py-2.5 rounded-xl text-xs font-extrabold text-black transition"
              >
                Save Date
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default SalesReports

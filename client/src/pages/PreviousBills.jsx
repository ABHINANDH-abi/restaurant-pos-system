import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import MainLayout from "../layout/mainlayout"
import api from "../api"
import {
  Calendar,
  Receipt,
  Search,
  Printer,
  X,
  ChevronLeft,
  RefreshCw,
  Trash2,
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

function PreviousBills() {
  const navigate = useNavigate()
  const today = new Date().toISOString().split("T")[0]
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]

  const [startDate, setStartDate] = useState(threeMonthsAgo)
  const [endDate, setEndDate] = useState(today)
  const [searchQuery, setSearchQuery] = useState("")
  
  const [sales, setSales] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  
  const [selectedBill, setSelectedBill] = useState(null)
  const [printModalOpen, setPrintModalOpen] = useState(false)

  useEffect(() => {
    fetchBills()
  }, [startDate, endDate])

  const fetchBills = async () => {
    setIsLoading(true)
    try {
      const res = await api.get("/dashboard/sales-report", {
        params: {
          startDate,
          endDate,
          orderType: "All",
        },
      })
      if (res.data.success) {
        setSales(res.data.sales)
      }
    } catch (err) {
      console.error("Error loading previous bills:", err)
    } finally {
      setIsLoading(false)
    }
  }

  // Filter sales list based on search query
  const filteredSales = sales.filter((s) => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return true
    
    return (
      s.invoiceNo.toLowerCase().includes(query) ||
      s.customer.toLowerCase().includes(query) ||
      s.mobile.toLowerCase().includes(query) ||
      s.grand.toString().includes(query)
    )
  })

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

  const handleOpenReceipt = (bill) => {
    setSelectedBill(bill)
    setPrintModalOpen(true)
  }

  const handleDeleteBill = async (invoiceNo) => {
    const id = invoiceNo.replace("AA", "")
    if (!confirm(`Are you sure you want to permanently delete invoice #${invoiceNo}? This cannot be undone.`)) {
      return
    }

    try {
      const res = await api.delete(`/dashboard/bills/${id}`)
      if (res.data.success) {
        alert(res.data.message)
        fetchBills()
      }
    } catch (err) {
      console.error("Error deleting bill:", err)
      alert(err.response?.data?.message || "Failed to delete bill.")
    }
  }

  return (
    <MainLayout>
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6 print:hidden">
        <div>
          <button
            onClick={() => navigate("/backoffice")}
            className="text-xs font-bold text-orange-400 hover:text-orange-300 transition flex items-center gap-1 mb-2"
          >
            <ChevronLeft size={14} /> Back to Backoffice
          </button>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent flex items-center gap-2.5">
            <Receipt size={32} className="text-orange-500" />
            Previous Bills Store
          </h1>
          <p className="text-zinc-400 mt-1 font-medium">Search, inspect, and reprint past invoices</p>
        </div>
        <button
          onClick={fetchBills}
          className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold border border-zinc-700 transition flex items-center gap-1.5 self-start sm:self-center"
        >
          <RefreshCw size={13} />
          Refresh List
        </button>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl mb-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end print:hidden">
        <div className="md:col-span-2">
          <label className="text-xs text-zinc-500 font-bold uppercase tracking-wider block mb-2">Search Invoice / Customer</label>
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-3.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search by Invoice # (e.g. AA1), Customer name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold text-white"
            />
          </div>
        </div>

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
      </div>

      {isLoading ? (
        <div className="h-[45vh] flex items-center justify-center print:hidden">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-400 text-xs font-semibold">Loading bills store...</p>
          </div>
        </div>
      ) : (
        <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 print:hidden">
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full text-left text-xs min-w-[900px]">
              <thead className="bg-zinc-900 border-b border-zinc-800">
                <tr>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Invoice #</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Customer</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Mobile</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider">Date</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Type</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Total Amount</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-center">Payment</th>
                  <th className="p-4 font-bold text-zinc-400 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-850">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="p-8 text-center text-zinc-550 text-xs font-bold uppercase tracking-wider">
                      No invoices found matching query parameters.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((sale, idx) => (
                    <tr key={idx} className="hover:bg-zinc-800/20 transition">
                      <td className="p-4 font-bold text-white tracking-widest">{sale.invoiceNo}</td>
                      <td className="p-4 font-semibold text-zinc-300">{sale.customer}</td>
                      <td className="p-4 text-zinc-400">{sale.mobile}</td>
                      <td className="p-4 text-zinc-400">{formatDate(sale.date)}</td>
                      <td className="p-4 text-center">
                        <span className={`text-[10px] px-2 py-0.5 rounded font-black border uppercase ${
                          sale.orderType === "Takeaway" 
                            ? "bg-blue-500/10 text-blue-400 border-blue-500/20" 
                            : "bg-orange-500/10 text-orange-400 border-orange-500/20"
                        }`}>
                          {sale.orderType}
                        </span>
                      </td>
                      <td className="p-4 text-right font-black text-white">₹{sale.grand.toFixed(2)}</td>
                      <td className="p-4 text-center font-bold text-zinc-400">{sale.cess || "Cash/UPI"}</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenReceipt(sale)}
                            className="bg-zinc-800 hover:bg-orange-500 hover:text-black font-extrabold px-3 py-1.5 rounded-lg text-xs border border-zinc-700 hover:border-orange-400 transition flex items-center gap-1"
                          >
                            <Printer size={12} />
                            View & Print
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DYNAMIC THERMAL RECEIPT PRINT MODAL OVERLAY */}
      {printModalOpen && selectedBill && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 print:p-0 print:bg-white print:relative print:z-0">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col items-center print:border-0 print:p-0 print:bg-white print:shadow-none">
            <h2 className="print:hidden text-2xl font-bold text-center text-white mb-1">
              Receipt Reprint
            </h2>
            <p className="print:hidden text-xs text-zinc-400 text-center mb-5">Invoice {selectedBill.invoiceNo} audit view</p>            {/* Receipt Box */}
            {(() => {
              const items = selectedBill.items || [];
              const discount = parseFloat(selectedBill.billDiscount || selectedBill.discount || 0);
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
                    
                    <span className="font-mono">{formatDate(selectedBill.date).dateStr}</span>
                    <span className="font-mono">{formatDate(selectedBill.date).timeStr}</span>
                    <span>POS 1</span>
                    <span className="text-right font-mono">AA{selectedBill.bill_no || selectedBill.id}</span>
                    
                    <div className="col-span-4 mt-1 border-t border-zinc-200 pt-1 text-black">
                      <div className="flex justify-between">
                        <span>Customer : {selectedBill.customer || "Walk-in Customer"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Order Type : {selectedBill.orderType}</span>
                        {selectedBill.table_number && <span>Table : {selectedBill.table_number}</span>}
                      </div>
                      <div className="flex justify-between">
                        <span>#KOT: AA{selectedBill.id}</span>
                        <span>Payment: {selectedBill.paymentMethod || selectedBill.payment?.method || "Cash"}</span>
                      </div>
                      {selectedBill.notes && (
                        <div className="text-[9px] italic mt-0.5 text-zinc-650 text-black">
                          Note: {selectedBill.notes}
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
                      <span className="uppercase">{selectedBill.employee || selectedBill.employeeName || "PERSIAN"}</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span>TotalQty</span>
                      <span className="font-mono">{totalQty.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span>Date & Time</span>
                      <span className="font-mono">{formatDate(selectedBill.date).dateTimeStr}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Actions */}
            <div className="print:hidden mt-6 flex gap-3 w-full">
              <button
                onClick={() => window.print()}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-3 rounded-xl text-sm font-bold text-white transition flex items-center justify-center gap-1.5"
              >
                <Printer size={14} /> Reprint Bill
              </button>
              <button
                onClick={() => {
                  setPrintModalOpen(false)
                  setSelectedBill(null)
                }}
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

export default PreviousBills

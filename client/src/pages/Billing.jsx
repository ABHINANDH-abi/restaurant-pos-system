import { useState, useEffect, useRef } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import axios from "axios"
import MainLayout from "../layout/mainlayout"
import api from "../api"
import { useAuth } from "../context/AuthContext"
import { Trash2 } from "lucide-react"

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

function Billing() {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editOrderId = searchParams.get("editOrderId")

  const [products, setProducts] = useState([])
  const [billItems, setBillItems] = useState([])
  const [search, setSearch] = useState("")
  const [tableNo, setTableNo] = useState("")
  const [orderType, setOrderType] = useState("Dine In")
  const [paymentMethod, setPaymentMethod] = useState("Cash")
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [orderNote, setOrderNote] = useState("")
  const [tables, setTables] = useState([])
  const [ratingSelected, setRatingSelected] = useState(0)
  const [ratingSaved, setRatingSaved] = useState(false)
  const [discountValue, setDiscountValue] = useState(0)
  const [discountType, setDiscountType] = useState("flat")
  
  // Refs
  const searchInputRef = useRef(null)
  const checkoutRef = useRef(null)
  
  // App UI state
  const [isLoading, setIsLoading] = useState(false)
  const [orderSuccess, setOrderSuccess] = useState(false)
  const [successDetails, setSuccessDetails] = useState(null)
  const [showMobileBill, setShowMobileBill] = useState(false)

  const orderNumber = Math.floor(Math.random() * 9000) + 1000

  useEffect(() => {
    fetchProducts()
    fetchTables()
    setTimeout(() => searchInputRef.current?.focus(), 150)

    const editId = searchParams.get("editOrderId")
    if (editId) {
      fetchOrderToEdit(editId)
    } else {
      const tableParam = searchParams.get("table")
      const typeParam = searchParams.get("type")
      setTableNo(tableParam || "")
      setOrderType(typeParam || "Dine In")
      setBillItems([])
      setOrderNote("")
      setDiscountValue(0)
    }
  }, [searchParams])

  // Auto-load active order for selected table if one exists (and we're not already editing)
  useEffect(() => {
    if (!tableNo || editOrderId) return

    const checkAndLoadActiveOrder = async () => {
      try {
        const response = await api.get("/orders")
        const activeOrder = response.data.find(
          (o) =>
            o.table_number === tableNo &&
            o.status &&
            o.status.toLowerCase() !== "completed"
        )
        if (activeOrder) {
          navigate(`/billing?editOrderId=${activeOrder.id}`, { replace: true })
        }
      } catch (err) {
        console.error("Error auto-loading active order for table:", err)
      }
    }

    checkAndLoadActiveOrder()
  }, [tableNo, editOrderId, navigate])

  const fetchOrderToEdit = async (orderId) => {
    setIsLoading(true)
    try {
      const res = await api.get(`/orders/${orderId}`)
      setTableNo(res.data.table_number || "")
      setOrderType(res.data.order_type || "Dine In")
      const cartItems = res.data.items.map((item) => ({
        id: item.product_id,
        name: item.product_name,
        price: item.price,
        qty: item.quantity,
      }))
      setBillItems(cartItems)
      setPaymentMethod(res.data.payment?.method || "Cash")
      setOrderNote(res.data.notes || "")
      setDiscountValue(res.data.discount || 0)
      setDiscountType("flat")
    } catch (err) {
      console.error("Error loading order for edit:", err)
      alert("Failed to load order details for editing.")
    } finally {
      setIsLoading(false)
    }
  }

  // Keep checkoutRef pointing to the latest handleCheckout on every render
  useEffect(() => { checkoutRef.current = handleCheckout })

  // Global keyboard shortcuts — registered once, uses checkoutRef to avoid stale closures
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && document.activeElement !== searchInputRef.current && document.activeElement.tagName !== "INPUT") {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
      if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault()
        const tbl = document.querySelector('input[placeholder^="Table"]')
        tbl?.focus(); tbl?.select()
      }
      if (e.altKey && e.key.toLowerCase() === "d") { e.preventDefault(); setOrderType("Dine In") }
      if (e.altKey && e.key.toLowerCase() === "p") { e.preventDefault(); setOrderType("Takeaway") }
      
      // Admin only shortcuts
      if (isAdmin) {
        if (e.altKey && e.key === "1") { e.preventDefault(); setPaymentMethod("Cash") }
        if (e.altKey && e.key === "2") { e.preventDefault(); setPaymentMethod("UPI") }
        if (e.altKey && e.key === "3") { e.preventDefault(); setPaymentMethod("Card") }
      }

      if (e.key === "F7") { e.preventDefault(); checkoutRef.current?.(false, "pending") }
      if (e.key === "F8" && isAdmin) { e.preventDefault(); checkoutRef.current?.(true, "completed") }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isAdmin])

  // Handle success modal keydown events (e.g., Space/Enter for Next Order, P for Print)
  useEffect(() => {
    if (!orderSuccess) return;

    const handleSuccessModalKey = (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleResetSuccess();
      }
      if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.print();
      }
    };

    window.addEventListener("keydown", handleSuccessModalKey);
    return () => {
      window.removeEventListener("keydown", handleSuccessModalKey);
    };
  }, [orderSuccess]);

  // Handle automatic Parcel charge injection when orderType is Takeaway (Parcel)
  useEffect(() => {
    const pProd = products.find((p) => p.name.toLowerCase() === "parcel")
    if (orderType === "Takeaway") {
      if (pProd && !billItems.some((item) => item.id === pProd.id)) {
        setBillItems((prev) => [...prev, { ...pProd, qty: 1 }])
      }
    } else {
      // If switching back to Dine In, remove it automatically
      if (pProd) {
        setBillItems((prev) => prev.filter((item) => item.id !== pProd.id))
      }
    }
  }, [orderType, products])

  const fetchProducts = async () => {
    try {
      const response = await api.get("/products")
      setProducts(response.data)
    } catch (error) {
      console.error("Error fetching products from server:", error)
    }
  }

  const getProductInfo = (product) => {
    if (product && product.unit) {
      return {
        baseName: product.name,
        size: product.unit.toUpperCase(),
      };
    }
    const name = product && typeof product === 'object' ? product.name : product || "";
    const match = name.match(/^(.*?)\s*\((QTR|HALF|FULL|Half|Full|Small|Medium|Large)(?:,\s*.*)?\)$/i);
    if (match) {
      return {
        baseName: match[1].trim(),
        size: match[2].toUpperCase(),
      };
    }
    return {
      baseName: name,
      size: null,
    };
  };

  const groupProducts = (productsList) => {
    const groups = {};
    productsList.forEach((product) => {
      const { baseName, size } = getProductInfo(product);
      const key = `${baseName}__${product.category || "General"}`;
      
      if (!groups[key]) {
        groups[key] = {
          baseName,
          category: product.category || "General",
          hasMultipleSizes: false,
          variants: [],
          singleProduct: null,
        };
      }
      
      if (size) {
        groups[key].hasMultipleSizes = true;
        groups[key].variants.push({
          ...product,
          size,
        });
      } else {
        groups[key].singleProduct = product;
      }
    });

    return Object.values(groups).map((group) => {
      if (group.hasMultipleSizes) {
        const sizeOrder = {
          QTR: 1, SMALL: 1,
          HALF: 2, MEDIUM: 2,
          FULL: 3, LARGE: 3,
        };
        group.variants.sort((a, b) => {
          const orderA = sizeOrder[a.size] || 99;
          const orderB = sizeOrder[b.size] || 99;
          return orderA - orderB;
        });
      }
      return group;
    });
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const searchTerm = search.toLowerCase();
      const grouped = groupProducts(products);
      const filtered = grouped.filter((group) => {
        const matchesSearch =
          group.baseName.toLowerCase().includes(searchTerm) ||
          group.category.toLowerCase().includes(searchTerm) ||
          (group.hasMultipleSizes &&
            group.variants.some((v) => v.name.toLowerCase().includes(searchTerm)));

        const matchesCategory =
          selectedCategory === "All" || group.category === selectedCategory;

        return matchesSearch && matchesCategory;
      });

      if (filtered.length === 1) {
        const match = filtered[0];
        if (!match.hasMultipleSizes) {
          addToBill(match.singleProduct);
          setSearch("");
        } else {
          const matchedVariant = match.variants.find(
            (v) =>
              v.size.toLowerCase().includes(searchTerm) ||
              v.name.toLowerCase().includes(searchTerm)
          ) || match.variants[0];
          
          if (matchedVariant) {
            addToBill(matchedVariant);
            setSearch("");
          }
        }
      }
    }
  };

  function addToBill(product) {
    let updatedItems = [...billItems];
    const existing = updatedItems.find((item) => item.id === product.id)
    if (existing) {
      updatedItems = updatedItems.map((item) =>
        item.id === product.id ? { ...item, qty: item.qty + 1 } : item
      )
    } else {
      updatedItems.push({ ...product, qty: 1 })
    }

    if (orderType === "Takeaway" && product.name.toLowerCase() !== "parcel") {
      const pProd = products.find((p) => p.name.toLowerCase() === "parcel")
      if (pProd && !updatedItems.some((item) => item.id === pProd.id)) {
        updatedItems.push({ ...pProd, qty: 1 })
      }
    }

    setBillItems(updatedItems)
  }

  function increaseQty(id) {
    const updated = billItems.map((item) =>
      item.id === id ? { ...item, qty: item.qty + 1 } : item
    )
    setBillItems(updated)
  }

  function decreaseQty(id) {
    const updated = billItems
      .map((item) => (item.id === id ? { ...item, qty: item.qty - 1 } : item))
      .filter((item) => item.qty > 0)
    setBillItems(updated)
  }

  function removeItemFromBill(id) {
    setBillItems(billItems.filter((item) => item.id !== id))
  }

  const fetchTables = async () => {
    try {
      const response = await api.get("/tables")
      if (response.data.success) {
        setTables(response.data.tables)
      }
    } catch (err) {
      console.error("Error fetching tables:", err)
    }
  }

  const handleSaveRating = async (stars) => {
    if (!successDetails || !successDetails.orderId) return
    setRatingSelected(stars)
    try {
      await api.patch(`/orders/${successDetails.orderId}/status`, {
        status: successDetails.status,
        employee_rating: stars,
      })
      setRatingSaved(true)
    } catch (error) {
      console.error("Error saving rating:", error)
      alert("Failed to submit rating feedback.")
    }
  }

  const handleResetSuccess = () => {
    setOrderSuccess(false)
    setSuccessDetails(null)
    setRatingSelected(0)
    setRatingSaved(false)
    setDiscountValue(0)
    setDiscountType("flat")
    setTimeout(() => {
      searchInputRef.current?.focus()
    }, 100)
  }

  const allTableOptions = tables.map((t) => t.table_number)

  const subtotal = billItems.reduce((sum, item) => sum + item.price * item.qty, 0)
  const appliedDiscount = discountType === "flat"
    ? parseFloat(discountValue || 0)
    : parseFloat(((subtotal * (discountValue || 0)) / 100).toFixed(2))
  const total = Math.max(0, parseFloat((subtotal - appliedDiscount).toFixed(2)))

  const handleCheckout = async (shouldPrint = false, targetStatus = "pending") => {
    if (billItems.length === 0) {
      alert("Please add items to the bill first!")
      return
    }

    if (orderType === "Dine In" && !tableNo) {
      alert("Please select a table for Dine In orders!")
      return
    }

    setIsLoading(true)
    try {
      if (editOrderId) {
        const payload = {
          items: billItems.map((item) => ({
            product_id: item.id,
            quantity: item.qty,
            price: item.price,
          })),
          total_amount: total,
          discount: appliedDiscount,
          payment_method: paymentMethod,
          notes: orderNote,
          status: targetStatus,
        }
        await api.put(`/orders/${editOrderId}`, payload)
        setIsLoading(false)

        if (shouldPrint) {
          setSuccessDetails({
            orderId: editOrderId,
            subtotal: subtotal,
            discount: appliedDiscount,
            total: total,
            items: [...billItems],
            tableNo: tableNo,
            orderType: orderType,
            paymentMethod: paymentMethod,
            status: targetStatus,
            notes: orderNote,
            employeeName: user?.name || "Admin",
          })
          setOrderSuccess(true)
          
          setTimeout(() => {
            window.print()
          }, 500)
        } else {
          navigate("/", { replace: true })
        }
        return
      }

      const payload = {
        table_number: tableNo || null,
        order_type: orderType,
        payment_method: paymentMethod,
        items: billItems,
        total_amount: total,
        discount: appliedDiscount,
        status: targetStatus,
        employee_name: user?.name || "Admin",
        notes: orderNote,
      }

      const response = await api.post("/orders/create", payload)
      
      if (response.data.success) {
        setSuccessDetails({
          orderId: response.data.orderId,
          subtotal: subtotal,
          discount: appliedDiscount,
          total: total,
          items: [...billItems],
          tableNo: tableNo,
          orderType: orderType,
          paymentMethod: paymentMethod,
          status: targetStatus,
          notes: orderNote,
          employeeName: user?.name || "Admin",
        })
        setOrderSuccess(true)
        
        if (shouldPrint) {
          setTimeout(() => {
            window.print()
          }, 500)
        }
        
        // Reset inputs
        setBillItems([])
        setTableNo("")
        setOrderNote("")
      }
    } catch (error) {
      console.error("Failed to place order:", error)
      alert("Error submitting order to database. Please check backend.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <MainLayout>
      {/* Reliable Web to Print CSS override style tag */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden !important;
          }
          .print-area, .print-area * {
            visibility: visible !important;
          }
          .print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            margin: 0 !important;
            padding: 2mm !important;
            background: white !important;
            color: black !important;
          }
        }
      `}} />
      <div className="flex flex-col lg:grid lg:grid-cols-3 gap-4 lg:gap-6 h-full print:hidden pb-24 lg:pb-0">
        {/* LEFT SIDE: Products & Filters */}
        <div className="lg:col-span-2 flex flex-col">
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-6 gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
                {isAdmin ? "Billing Counter" : "Place Order"}
              </h1>
              <p className="text-sm md:text-base text-zinc-400 mt-1">
                {isAdmin ? "Real-time point of sale management" : "Create new orders for kitchen queue"}
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full xl:w-auto">
              <select
                value={tableNo}
                disabled={!!editOrderId}
                onChange={(e) => setTableNo(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 text-white px-4 py-3 rounded-xl outline-none w-full sm:w-40 focus:border-orange-500 transition-all font-semibold text-center disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <option value="">{orderType === "Takeaway" ? "No Table" : "Select Table"}</option>
                {allTableOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              {/* Order Type Toggle */}
              <div className="flex gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setOrderType("Dine In")}
                  className={`px-4 py-3 rounded-xl text-sm font-bold border transition flex flex-col items-center justify-center flex-1 sm:min-w-[100px] leading-tight ${
                    orderType === "Dine In"
                      ? "bg-orange-500 text-black border-orange-400"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                  }`}
                >
                  <span>🍽 Dine In</span>
                  <span className="text-[9px] opacity-70 mt-0.5 font-medium hidden sm:block">Alt+D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("Takeaway")}
                  className={`px-4 py-3 rounded-xl text-sm font-bold border transition flex flex-col items-center justify-center flex-1 sm:min-w-[100px] leading-tight ${
                    orderType === "Takeaway"
                      ? "bg-blue-500 text-white border-blue-400"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                  }`}
                >
                  <span>📦 Parcel</span>
                  <span className="text-[9px] opacity-70 mt-0.5 font-medium hidden sm:block">Alt+P</span>
                </button>
              </div>

              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search products... [/]"
                value={search}
                onKeyDown={handleSearchKeyDown}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 text-white px-4 py-3 rounded-xl outline-none w-full sm:w-64 focus:border-orange-500 transition-all shrink-0"
              />
            </div>
          </div>
               {/* Category Selector Tabs */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-none">
            {["All", ...new Set(products.map((p) => p.category).filter(Boolean))].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-orange-500 text-black border-orange-400 font-extrabold"
                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Products Grid */}
          <div className="flex-1 overflow-y-auto lg:max-h-[calc(100dvh-270px)] pr-1 pb-24 lg:pb-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:gap-4">
              {groupProducts(products)
                .filter((group) => {
                  const searchTerm = search.toLowerCase();
                  const matchesSearch =
                    group.baseName.toLowerCase().includes(searchTerm) ||
                    group.category.toLowerCase().includes(searchTerm) ||
                    (group.hasMultipleSizes &&
                      group.variants.some((v) => v.name.toLowerCase().includes(searchTerm)));

                  const matchesCategory =
                    selectedCategory === "All" || group.category === selectedCategory;

                  return matchesSearch && matchesCategory;
                })
                .map((group) => {
                  if (group.hasMultipleSizes) {
                    return (
                      <div
                        key={`${group.baseName}__${group.category}`}
                        className="group bg-zinc-900/60 transition-all p-4 rounded-2xl border border-zinc-800/80 text-left flex flex-col justify-between h-40"
                      >
                        <div>
                          <span className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded font-medium uppercase tracking-wider">
                            {group.category || "General"}
                          </span>
                          <h2 className="text-base font-bold mt-1.5 leading-tight text-white line-clamp-2">
                            {group.baseName}
                          </h2>
                        </div>

                        <div
                          className="grid gap-1.5 mt-2 w-full"
                          style={{
                            gridTemplateColumns: `repeat(${group.variants.length}, minmax(0, 1fr))`,
                          }}
                        >
                          {group.variants.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => addToBill(v)}
                              className="bg-zinc-800 hover:bg-orange-500 text-white hover:text-black transition-all py-1.5 px-0.5 rounded-lg flex flex-col items-center justify-center border border-zinc-750 hover:border-orange-400"
                            >
                              <span className="text-[9px] font-bold uppercase text-zinc-400 hover:text-black/60 group-hover:text-zinc-650">
                                {v.size}
                              </span>
                              <span className="text-[11px] font-black mt-0.5">₹{v.price}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  } else {
                    return (
                      <button
                        key={`${group.baseName}__${group.category}`}
                        type="button"
                        onClick={() => addToBill(group.singleProduct)}
                        className="group bg-zinc-900/60 hover:bg-orange-500 hover:text-black transition-all p-4 rounded-2xl border border-zinc-800/80 hover:border-orange-400 text-left flex flex-col justify-between h-40"
                      >
                        <div>
                          <span className="text-xs px-2 py-0.5 bg-zinc-800 text-zinc-400 group-hover:bg-black/20 group-hover:text-black rounded font-medium uppercase tracking-wider">
                            {group.category || "General"}
                          </span>
                          <h2 className="text-base font-bold mt-1.5 leading-tight group-hover:text-black line-clamp-2">
                            {group.baseName}
                          </h2>
                        </div>
                        <div className="flex justify-between items-baseline w-full mt-2">
                          <p className="text-lg font-bold">₹{group.singleProduct.price}</p>
                        </div>
                      </button>
                    );
                  }
                })}
            </div>
          </div>

          {/* Keyboard Shortcut Help Banner */}
          <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-3 mt-4 text-xs text-zinc-400 flex items-center justify-between gap-4 font-semibold">
            <span className="text-orange-400 font-bold flex items-center gap-1.5 whitespace-nowrap">
              <span>⚡</span> Keyboard Hotkeys:
            </span>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">/</kbd> Search</div>
              <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">Alt+T</kbd> Table</div>
              <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">Alt+D/P</kbd> Type</div>
              {isAdmin && (
                <>
                  <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">Alt+1/2/3</kbd> Pay</div>
                  <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">F8</kbd> Complete</div>
                </>
              )}
              <div><kbd className="bg-zinc-850 px-1 py-0.5 rounded border border-zinc-700 text-[10px] text-white font-mono">F7</kbd> {isAdmin ? "Kitchen" : "Place Order"}</div>
            </div>
          </div>
        </div>
            {/* MOBILE FLOATING BILL SUMMARY */}
        {!showMobileBill && (
          <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40 bg-zinc-800 border border-zinc-700 rounded-2xl p-4 flex justify-between items-center shadow-2xl shadow-black/80" onClick={() => setShowMobileBill(true)}>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-zinc-400">{billItems.length} items</span>
              <span className="text-lg font-black text-orange-400">₹{subtotal}</span>
            </div>
            <button type="button" className="bg-orange-500 text-black px-6 py-2 rounded-xl font-extrabold shadow-lg">
              View Bill
            </button>
          </div>
        )}

        {/* BILL SECTION (RIGHT SIDE) */}
        <div className={`
          lg:relative lg:translate-y-0 lg:h-[calc(100dvh-110px)] lg:w-auto lg:bg-zinc-900 lg:border lg:border-zinc-800 lg:rounded-2xl lg:p-5 lg:opacity-100 lg:shadow-2xl lg:flex lg:flex-col lg:max-h-[calc(100dvh-80px)]
          fixed inset-x-0 bottom-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-3xl p-5 flex flex-col h-[85dvh] shadow-2xl shadow-black/80 transition-transform duration-300 ease-in-out
          ${showMobileBill ? 'translate-y-0' : 'translate-y-full lg:translate-y-0'}
        `}>
          {/* Mobile close button drawer header */}
          <div className="lg:hidden flex justify-between items-center pb-3 border-b border-zinc-800 mb-4 shrink-0">
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Current Order</span>
            <button 
              type="button"
              onClick={(e) => { e.stopPropagation(); setShowMobileBill(false); }} 
              className="text-sm font-extrabold text-orange-400 hover:text-orange-300"
            >
              ✕ Close Drawer
            </button>
          </div>

          <div className="mb-4 border-b border-zinc-800 pb-3 shrink-0">
            <h2 className="text-2xl font-bold tracking-tight flex items-center justify-between">
              <span>Current Invoice</span>
              <span className="text-xs px-2.5 py-1 bg-zinc-800 text-zinc-400 rounded-lg">Token #{orderNumber}</span>
            </h2>
            <div className="flex justify-between mt-3 text-zinc-400 text-sm">
              <p>Table: <strong className="text-white">{tableNo || "--"}</strong></p>
              <p>Type: <strong className="text-white">{orderType}</strong></p>
            </div>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-4 mb-4">
            {/* Bill Items */}
            <div className="space-y-3">
              {billItems.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-zinc-500">
                  <p className="text-base font-bold">No items selected</p>
                  <p className="text-xs mt-1 text-zinc-600">Click products on the left to add</p>
                </div>
              ) : (
                billItems.map((item) => (
                  <div key={item.id} className="bg-zinc-800/40 border border-zinc-800 p-3.5 rounded-xl transition hover:border-zinc-700">
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-semibold text-white leading-tight">
                          {item.name} {item.unit && <span className="text-zinc-500 font-bold text-xs ml-1">({item.unit})</span>}
                        </h3>
                        <p className="text-zinc-400 text-xs mt-1">₹{item.price} each</p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => decreaseQty(item.id)}
                          className="bg-zinc-800 hover:bg-red-500/20 hover:text-red-400 border border-zinc-700 w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg transition"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-bold text-sm text-white">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => increaseQty(item.id)}
                          className="bg-zinc-800 hover:bg-green-500/20 hover:text-green-400 border border-zinc-700 w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg transition"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItemFromBill(item.id)}
                          className="bg-zinc-800 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 border border-zinc-700 hover:border-red-500/20 w-8 h-8 rounded-lg flex items-center justify-center transition ml-1"
                          title="Remove Item"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Manual Parcel Button for Dine-In */}
            {orderType === "Dine In" && (
              <div className="border-t border-zinc-800/60 pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    const pProd = products.find((p) => p.name.toLowerCase() === "parcel")
                    if (pProd) {
                      if (!billItems.some((item) => item.id === pProd.id)) {
                        addToBill(pProd)
                      } else {
                        alert("Parcel charge is already added to this bill.")
                      }
                    } else {
                      alert("Parcel product charge not found in menu catalog.")
                    }
                  }}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-750 text-zinc-300 font-extrabold py-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                >
                  <span>📦</span> Add Parcel Packing Charge (₹{products.find((p) => p.name.toLowerCase() === "parcel")?.price || 10})
                </button>
              </div>
            )}

            {/* Payment Method Selector */}
            {isAdmin && (
              <div className="border-t border-zinc-800/60 pt-3.5">
                <label className="text-xs text-zinc-400 block mb-2 flex justify-between">
                  <span>Payment Method</span>
                  <span className="text-[10px] text-zinc-600">Alt + 1 / 2 / 3</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: "Cash", shortcut: "Alt+1" },
                    { name: "UPI", shortcut: "Alt+2" },
                    { name: "Card", shortcut: "Alt+3" }
                  ].map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setPaymentMethod(item.name)}
                      className={`py-2 text-xs font-bold rounded-xl border transition flex flex-col items-center justify-center leading-tight ${
                        paymentMethod === item.name
                          ? "bg-orange-500 text-black border-orange-400"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                      }`}
                    >
                      <span>{item.name}</span>
                      <span className="text-[9px] opacity-70 mt-0.5 font-medium">{item.shortcut}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Order Note */}
            <div className="border-t border-zinc-800/60 pt-3.5">
              <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1.5 flex justify-between">
                <span>Order Note (Extra Gravy/Rice/Mayonnaise)</span>
              </label>
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="e.g. Extra gravy, extra mayonnaise..."
                className="w-full bg-zinc-950 border border-zinc-800 text-white px-3 py-2 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold placeholder:text-zinc-650"
              />
            </div>

            {/* Discount Input Controls */}
            <div className="border-t border-zinc-800/60 pt-3.5">
              <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1.5 flex justify-between">
                <span>Apply Bill Discount</span>
                {appliedDiscount > 0 && <span className="text-red-400 font-black">-₹{appliedDiscount.toFixed(2)}</span>}
              </label>
              <div className="flex gap-2">
                <div className="flex rounded-xl overflow-hidden border border-zinc-800 shrink-0 bg-zinc-950">
                  <button
                    type="button"
                    onClick={() => setDiscountType("flat")}
                    className={`px-3 py-2 text-xs font-bold transition ${discountType === "flat" ? "bg-orange-500 text-black" : "text-zinc-400 hover:text-white"}`}
                  >
                    ₹
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType("percent")}
                    className={`px-3 py-2 text-xs font-bold transition ${discountType === "percent" ? "bg-orange-500 text-black" : "text-zinc-400 hover:text-white"}`}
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
                  className="flex-1 bg-zinc-950 border border-zinc-800 text-white px-3 py-2 rounded-xl outline-none focus:border-orange-500 text-xs font-semibold placeholder:text-zinc-650"
                />
              </div>
            </div>
          </div>

          {/* Total & Checkout */}
          <div className="border-t border-zinc-800 pt-4 shrink-0">
            {appliedDiscount > 0 && (
              <div className="flex justify-between text-sm font-semibold mb-2 text-zinc-400">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-2xl font-black mb-4 text-white">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>

            <div className="flex flex-col gap-2.5">
              {editOrderId ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleCheckout(false, "pending")}
                    disabled={isLoading || billItems.length === 0}
                    className="w-full bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl text-xs transition border border-zinc-750 flex flex-col items-center justify-center leading-tight"
                  >
                    <span>💾 Update Order</span>
                    <span className="text-[9px] opacity-70 mt-0.5">Keep Active</span>
                  </button>
                  <button
                    onClick={() => handleCheckout(true, "completed")}
                    disabled={isLoading || billItems.length === 0}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold py-3.5 rounded-xl text-xs transition shadow-lg shadow-orange-500/20 flex flex-col items-center justify-center leading-tight border border-orange-400"
                  >
                    <span>💳 Settle & Pay</span>
                    <span className="text-[9px] opacity-80 mt-0.5">Settle + Print</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Send to Kitchen / Place Order */}
                  <button
                    onClick={() => handleCheckout(false, "pending")}
                    disabled={isLoading || billItems.length === 0}
                    className={`w-full disabled:opacity-50 font-bold py-3.5 rounded-xl text-sm transition flex items-center justify-center gap-2 border flex-col leading-tight ${
                      orderType === "Takeaway"
                        ? "bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border-blue-500/30"
                        : "bg-zinc-800 hover:bg-zinc-700 text-white border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {orderType === "Takeaway" ? "📦" : "🍽"}
                      {isAdmin ? "Send to Kitchen — " : "Place Order — "}
                      <span className="font-black">
                        {orderType === "Takeaway" ? "Parcel" : "Dine In"}
                      </span>
                    </div>
                    <span className="text-[10px] opacity-70 font-medium mt-0.5">
                      Press [F7] to {isAdmin ? "send to kitchen" : "place order"}
                    </span>
                  </button>

                  {/* Print Bill / Settle & Pay / Settle Only */}
                  {isAdmin && (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleCheckout(true, "printed")}
                        disabled={isLoading || billItems.length === 0}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-[10px] flex flex-col items-center justify-center leading-tight"
                      >
                        <span>🖨️ Print Bill</span>
                        <span className="text-[8px] opacity-75 mt-0.5">POS Print</span>
                      </button>
                      <button
                        onClick={() => handleCheckout(true, "completed")}
                        disabled={isLoading || billItems.length === 0}
                        className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-black font-extrabold py-3 rounded-xl text-[10px] flex flex-col items-center justify-center leading-tight shadow-md shadow-orange-500/10"
                      >
                        <span>💳 Settle & Pay</span>
                        <span className="text-[8px] opacity-80 mt-0.5">Settle + Print</span>
                      </button>
                      <button
                        onClick={() => handleCheckout(false, "completed")}
                        disabled={isLoading || billItems.length === 0}
                        className="bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-[10px] flex flex-col items-center justify-center leading-tight border border-zinc-700"
                      >
                        <span>✅ Settle Only</span>
                        <span className="text-[8px] opacity-75 mt-0.5">Settle Only</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RENDER DYNAMIC SUCCESS RECEIPT MODAL */}
      {orderSuccess && successDetails && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 print:p-0 print:bg-white print:relative print:z-0">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col items-center print:border-0 print:p-0 print:bg-white print:shadow-none">
            <div className="print:hidden w-12 h-12 bg-green-500/10 text-green-400 rounded-full flex items-center justify-center mb-4 font-bold text-xl">
              ✓
            </div>
            <h2 className="print:hidden text-2xl font-bold text-center text-white mb-1">
              {successDetails.status === "completed"
                ? "Order & Bill Settled!"
                : isAdmin
                ? "Sent to Kitchen!"
                : "Order Placed Successfully!"}
            </h2>
            <p className="print:hidden text-xs text-zinc-400 text-center mb-5">
              {successDetails.status === "completed" ? `Order #${successDetails.orderId} recorded` : `Order #${successDetails.orderId} placed`}
            </p>
            
            {successDetails.status === "completed" || successDetails.status === "printed" ? (() => {
              const items = successDetails.items || [];
              const discount = successDetails.discount || 0;
              const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.price || 0) * parseFloat(item.qty || item.quantity || 0)), 0);
              const total = Math.max(0, subtotal - parseFloat(discount || 0));
              const scale = subtotal > 0 ? total / subtotal : 1;

              let totalTaxable = 0;
              let totalTax = 0;
              let totalQty = 0;

              items.forEach((item) => {
                const qty = parseFloat(item.qty || item.quantity || 0);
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
                <div className="print-area w-full bg-white text-black p-2 font-mono text-[10px]" style={{ width: '72mm', color: '#000', margin: '0 auto' }}>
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
                    
                    <span className="font-mono">{formatDate(successDetails.created_at || new Date()).dateStr}</span>
                    <span className="font-mono">{formatDate(successDetails.created_at || new Date()).timeStr}</span>
                    <span>POS 1</span>
                    <span className="text-right font-mono">AA{successDetails.orderId}</span>
                    
                    <div className="col-span-4 mt-1 border-t border-zinc-200 pt-1 text-black">
                      <div className="flex justify-between">
                        <span>Customer : Walk-in Customer</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Order Type : {successDetails.orderType}</span>
                        {successDetails.tableNo && <span>Table : {successDetails.tableNo}</span>}
                      </div>
                      <div className="flex justify-between">
                        <span>#KOT: AA{successDetails.orderId}</span>
                        <span>Payment: {successDetails.paymentMethod}</span>
                      </div>
                      {successDetails.notes && (
                        <div className="text-[9px] italic mt-0.5 text-zinc-600">
                          Note: {successDetails.notes}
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
                          <span className="flex-1 font-bold uppercase">{item.name || item.product_name}</span>
                        </div>
                        <div className="flex justify-between text-right font-mono pl-5 text-[9px]">
                          <span className="w-8 text-right">{parseFloat(item.qty || item.quantity || 0).toFixed(1)}</span>
                          <span className="w-12 text-right">{parseFloat(item.price || 0).toFixed(2)}</span>
                          <span className="w-10 text-right">{parseFloat(item.tax_percentage || item.products?.tax_percentage || 5.0).toFixed(1)}%</span>
                          <span className="w-14 text-right font-bold">{(parseFloat(item.qty || item.quantity || 0) * parseFloat(item.price || 0)).toFixed(2)}</span>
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
                      <span className="uppercase">{successDetails.employeeName || "PERSIAN"}</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span>TotalQty</span>
                      <span className="font-mono">{totalQty.toFixed(2)}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span>Date & Time</span>
                      <span className="font-mono">{formatDate(successDetails.created_at || new Date()).dateTimeStr}</span>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <div className="print-area bg-white text-black p-2 font-mono text-xs w-full" style={{ width: '72mm', color: '#000', margin: '0 auto' }}>
                <div className="text-center border-b-2 border-black pb-2 mb-2">
                  <h2 className="text-sm font-extrabold tracking-widest uppercase">*** KITCHEN ORDER TICKET (KOT) ***</h2>
                  <p className="text-[10px] font-bold uppercase">{localStorage.getItem("pd_store") || "Persian Qureshi Mandi"}</p>
                </div>

                <div className="text-[10px] space-y-1 mb-2">
                  <div className="flex justify-between">
                    <span><strong>KOT No:</strong> #{successDetails.orderId}</span>
                    <span><strong>Date:</strong> {new Date().toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span><strong>Time:</strong> {new Date().toLocaleTimeString()}</span>
                    <span><strong>Server:</strong> {successDetails.employeeName || user?.name || "Admin"}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-300 pt-1 mt-1 font-bold">
                    <span>Type: {successDetails.orderType}</span>
                    {successDetails.tableNo && <span>Table: {successDetails.tableNo}</span>}
                  </div>
                </div>

                {/* Items */}
                <div className="border-t-2 border-b-2 border-black py-2 my-2 space-y-1.5">
                  {successDetails.items.map((item, idx) => {
                    const { baseName, size } = getProductInfo(item);
                    return (
                      <div key={idx} className="flex justify-between items-start text-xs font-bold">
                        <span>
                          {item.qty} X {baseName}
                          {size && <span className="text-[10px] ml-1 font-black">/ {size}</span>}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Note */}
                {successDetails.notes && (
                  <div className="border-2 border-black p-2 my-2 bg-zinc-100 text-center font-extrabold text-xs tracking-wide">
                    *** INSTRUCTIONS ***
                    <p className="mt-1 uppercase text-xs">{successDetails.notes}</p>
                  </div>
                )}

                <div className="text-center text-[9px] border-t border-dashed border-zinc-400 pt-2 mt-2">
                  *** End of KOT Ticket ***
                </div>
              </div>
            )}

            {/* Customer Rating Star Selector */}
            <div className="print:hidden bg-zinc-950/60 p-4 rounded-2xl border border-zinc-850 my-4 w-full text-center">
              <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mb-2">
                Rate Service by {successDetails.employeeName || "Waiter"}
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

            {/* Close Buttons */}
            <div className="print:hidden mt-2 flex gap-3 w-full">
              {isAdmin && (
                <button
                  onClick={() => window.print()}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-3 rounded-xl text-sm font-bold text-white transition"
                >
                  Print Receipt
                </button>
              )}
              <button
                onClick={handleResetSuccess}
                className={`flex-1 bg-orange-500 hover:bg-orange-600 py-3 rounded-xl text-sm font-extrabold text-black transition ${!isAdmin ? 'w-full' : ''}`}
              >
                Next Order
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  )
}

export default Billing
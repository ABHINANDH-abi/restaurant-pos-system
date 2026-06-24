import { useState, useEffect } from "react"
import axios from "axios"
import MainLayout from "../layout/mainlayout"
import { Package, Plus, Trash2, Tag, Layers, Landmark } from "lucide-react"
import api from "../api"

function Products() {
  const [products, setProducts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    unit: "",
    tax_percentage: "5",
  })
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    try {
      const response = await api.get("/products")
      setProducts(response.data)
    } catch (error) {
      console.error("Error fetching products:", error)
    } finally {
      setIsLoading(false)
    }
  }

  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
    setErrorMsg("")
  }

  const addProduct = async () => {
    if (!formData.name || !formData.category || !formData.price) {
      setErrorMsg("All product parameters must be filled in!")
      return
    }

    try {
      const response = await api.post("/products", {
        ...formData,
        stock: 99999,
        tax_percentage: parseFloat(formData.tax_percentage || 5.0)
      })
      if (response.data.success) {
        fetchProducts()
        setFormData({
          name: "",
          category: "",
          price: "",
          unit: "",
          tax_percentage: "5",
        })
      }
    } catch (error) {
      console.error("Error creating product:", error)
      setErrorMsg("Failed to add product to database.")
    }
  }

  const deleteProduct = async (id) => {
    if (!confirm("Are you sure you want to delete this product?")) return

    try {
      const response = await api.delete(`/products/${id}`)
      if (response.data.success) {
        fetchProducts()
      }
    } catch (error) {
      console.error("Error deleting product:", error)
      alert("Failed to delete product from database.")
    }
  }

  return (
    <MainLayout>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-500 bg-clip-text text-transparent">
            Menu & Products
          </h1>
          <p className="text-zinc-400 mt-1 font-medium">Manage prices and food categories</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 flex items-center gap-2">
          <Package size={14} className="text-orange-500" />
          <span>{products.length} active items</span>
        </div>
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-3 gap-6">
        {/* ADD PRODUCT FORM PANEL (LEFT) */}
        <div className="bg-zinc-900/40 p-6 rounded-2xl border border-zinc-800 flex flex-col h-fit">
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <Plus size={20} className="text-orange-500" />
            Add New Menu Item
          </h2>

          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs font-semibold mb-4">
              {errorMsg}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Product Name</label>
              <div className="relative">
                <Tag size={14} className="absolute left-3.5 top-4 text-zinc-500" />
                <input
                  type="text"
                  name="name"
                  placeholder="e.g. Kuzhimandhi Quarter"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3.5 rounded-xl outline-none focus:border-orange-500 text-sm font-semibold text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Category</label>
              <div className="relative">
                <Layers size={14} className="absolute left-3.5 top-4 text-zinc-500" />
                <input
                  type="text"
                  name="category"
                  placeholder="e.g. Mandhi, Grill, Beverages"
                  value={formData.category}
                  onChange={handleChange}
                  className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3.5 rounded-xl outline-none focus:border-orange-500 text-sm font-semibold text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Price (₹)</label>
              <div className="relative">
                <Landmark size={14} className="absolute left-3.5 top-4 text-zinc-500" />
                <input
                  type="number"
                  name="price"
                  placeholder="Price"
                  value={formData.price}
                  onChange={handleChange}
                  className="w-full bg-zinc-950 border border-zinc-850 pl-10 pr-4 py-3.5 rounded-xl outline-none focus:border-orange-500 text-sm font-semibold text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Unit / Portion Size</label>
              <select
                name="unit"
                value={formData.unit || ""}
                onChange={handleChange}
                className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-sm font-semibold text-white"
              >
                {((cat) => {
                  const catL = (cat || "").toLowerCase();
                  const isM = catL.includes("mandhi") || catL.includes("mandi") || catL.includes("al fahham") || catL.includes("al fahm") || catL.includes("alfahm");
                  const isD = catL.includes("drink") || catL.includes("beverage") || catL.includes("juice") || catL.includes("soda");
                  
                  if (isM) return ["None", "QTR", "Half", "Full"];
                  if (isD) return ["None", "500ml", "1Ltr"];
                  return ["None", "QTR", "Half", "Full", "500ml", "1Ltr"];
                })(formData.category).map((opt) => (
                  <option key={opt} value={opt === "None" ? "" : opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1.5 font-bold uppercase tracking-wider">Tax Percentage (%)</label>
              <input
                type="number"
                name="tax_percentage"
                placeholder="e.g. 5"
                value={formData.tax_percentage}
                onChange={handleChange}
                className="w-full bg-zinc-950 border border-zinc-850 px-4 py-3 rounded-xl outline-none focus:border-orange-500 text-sm font-semibold text-white"
              />
            </div>

            <button
              onClick={addProduct}
              className="w-full mt-2 bg-orange-500 hover:bg-orange-600 transition py-4 rounded-xl font-bold text-sm text-black shadow-lg shadow-orange-500/10"
            >
              Add Item to POS Menu
            </button>
          </div>
        </div>

        {/* PRODUCTS TABLE DISPLAY (RIGHT) */}
        <div className="lg:col-span-2 bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 overflow-hidden flex flex-col">
          <h2 className="text-2xl font-bold text-white mb-5">Menu Catalog</h2>

          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2">
              <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-zinc-500 text-xs mt-2">Refreshing catalog...</p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[60vh] rounded-xl border border-zinc-850">
              <table className="w-full text-left">
                <thead className="bg-zinc-900 border-b border-zinc-800">
                  <tr>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Item Name</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Category</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Price</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider">Tax</th>
                    <th className="p-4 text-xs font-bold text-zinc-400 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-850">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-zinc-500 text-sm font-semibold">
                        No products seeded. Use the form on the left to add your first menu item!
                      </td>
                    </tr>
                  ) : (
                    products.map((product) => (
                      <tr key={product.id} className="hover:bg-zinc-850/20 transition">
                        <td className="p-4 font-bold text-white">
                          {product.name} {product.unit && <span className="text-zinc-500 text-xs font-semibold ml-1">({product.unit})</span>}
                        </td>
                        <td className="p-4">
                          <span className="text-xs px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded font-medium">
                            {product.category || "General"}
                          </span>
                        </td>
                        <td className="p-4 font-extrabold text-white">₹{product.price}</td>
                        <td className="p-4 font-semibold text-zinc-300">{product.tax_percentage || 0}%</td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => deleteProduct(product.id)}
                            className="bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 p-2 rounded-lg border border-zinc-750 transition"
                          >
                            <Trash2 size={15} />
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
    </MainLayout>
  )
}

export default Products
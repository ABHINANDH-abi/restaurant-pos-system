import { useState, useEffect } from "react"
import { useParams } from "react-router-dom"
import api from "../api"
import { Star, CheckCircle, Coffee } from "lucide-react"

export default function CustomerRating() {
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetchOrderDetails()
  }, [orderId])

  const fetchOrderDetails = async () => {
    try {
      const res = await api.get(`/orders/${orderId}`)
      setOrder(res.data)
    } catch (err) {
      console.error("Error fetching order details for rating:", err)
      setError("Unable to load details for this order invoice. It may have been settled or deleted.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmitRating = async () => {
    if (rating === 0) {
      alert("Please select a star rating before submitting!")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await api.patch(`/orders/${orderId}/rating`, {
        rating: rating
      })
      if (res.data.success) {
        setIsSubmitted(true)
      }
    } catch (err) {
      console.error("Error submitting rating:", err)
      alert(err.response?.data?.message || "Failed to submit rating. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-zinc-400 text-xs font-semibold">Connecting to Persian Qureshi Mandi feedback gateway...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl max-w-sm w-full text-center space-y-4">
          <div className="text-red-500 text-4xl">⚠️</div>
          <h2 className="text-xl font-bold text-white">Oops!</h2>
          <p className="text-zinc-400 text-sm">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background glows */}
      <div className="absolute top-[-120px] left-[-100px] w-[500px] h-[500px] bg-orange-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-80px] right-[-80px] w-[400px] h-[400px] bg-amber-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md z-10 mx-auto">
        {/* Brand Logo header */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-zinc-850 shadow-xl mb-3 flex items-center justify-center bg-zinc-900">
            <Coffee className="text-orange-500" size={28} />
          </div>
          <h1 className="text-xl font-black text-white uppercase tracking-wider">Persian Qureshi Mandi</h1>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold mt-1">Dine-in Customer Feedback</p>
        </div>

        {/* Dynamic Card */}
        <div className="bg-zinc-900/60 border border-zinc-850 rounded-3xl p-8 shadow-2xl backdrop-blur relative">
          {isSubmitted ? (
            <div className="text-center space-y-5 py-6">
              <div className="flex justify-center">
                <CheckCircle className="text-emerald-500 animate-bounce" size={60} />
              </div>
              <h2 className="text-2xl font-extrabold text-white">Thank You!</h2>
              <p className="text-zinc-400 text-sm leading-relaxed">
                Your feedback has been submitted successfully. We appreciate your review and look forward to serving you again!
              </p>
              <div className="pt-4">
                <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold px-3 py-1.5 rounded-full uppercase tracking-wider">
                  Rating Saved: {rating} Stars
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-bold text-white">Rate Your Experience</h2>
                <p className="text-zinc-400 text-xs mt-1">Help us improve our service by rating your server.</p>
              </div>

              {/* Service Info Block */}
              <div className="bg-zinc-950/80 border border-zinc-850/50 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider">Your Server</span>
                <span className="text-base font-extrabold text-orange-400 mt-0.5">{order?.employee || "Our Team"}</span>
                <div className="flex gap-4 mt-2.5 text-[10px] text-zinc-400 border-t border-zinc-900 pt-2.5 w-full justify-center">
                  <span>Table: <strong className="text-white font-bold">{order?.table_number || "Dine In"}</strong></span>
                  <span className="text-zinc-700">|</span>
                  <span>Invoice: <strong className="text-white font-mono font-bold">#AA{order?.bill_no || order?.id}</strong></span>
                </div>
              </div>

              {/* Interactive Star Row */}
              <div className="flex flex-col items-center space-y-2 py-4">
                <div className="flex gap-3 justify-center">
                  {[1, 2, 3, 4, 5].map((starNum) => {
                    const isActive = starNum <= (hoverRating || rating)
                    return (
                      <button
                        key={starNum}
                        type="button"
                        onClick={() => setRating(starNum)}
                        onMouseEnter={() => setHoverRating(starNum)}
                        onMouseLeave={() => setHoverRating(StarNum => 0)}
                        className="transition-all duration-150 transform hover:scale-125 focus:outline-none"
                      >
                        <Star
                          size={36}
                          fill={isActive ? "#f97316" : "transparent"}
                          className={`${isActive ? "text-orange-500 drop-shadow-[0_0_10px_rgba(249,115,22,0.4)]" : "text-zinc-650"}`}
                        />
                      </button>
                    )
                  })}
                </div>
                <div className="h-5 text-center">
                  {rating > 0 && (
                    <span className="text-xs font-bold text-zinc-300">
                      {rating === 5 && "⭐ Excellent Service!"}
                      {rating === 4 && "⭐ Good Service"}
                      {rating === 3 && "⭐ Average Service"}
                      {rating === 2 && "⭐ Needs Improvement"}
                      {rating === 1 && "⭐ Poor Service"}
                    </span>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="button"
                onClick={handleSubmitRating}
                disabled={rating === 0 || isSubmitting}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:hover:bg-orange-500 text-black font-black py-4 rounded-2xl transition shadow-lg shadow-orange-500/10 text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                    Submitting feedback...
                  </>
                ) : (
                  "Submit Rating"
                )}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-zinc-700 text-[10px] mt-6 uppercase tracking-wider font-semibold">
          Persian Qureshi Mandi POS · Real-time Customer Experience
        </p>
      </div>
    </div>
  )
}

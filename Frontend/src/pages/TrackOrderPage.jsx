import React, { useEffect, useState } from "react";
import axios from "axios";
import serverUrl from "../../config.js";
import { useNavigate, useParams } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";
import DeliveryBoyTracking from "../components/DeliveryBoyTracking.jsx";

function TrackOrderPage() {
  const { orderId } = useParams();
  const [currentOrder, setCurrentOrder] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleGetOrder = async () => {
    try {
      const result = await axios.get(
        `${serverUrl}/api/order/get-order-by-id/${orderId}`,
        { withCredentials: true },
      );
      setCurrentOrder(result.data);
    } catch (error) {
      console.log(error);
      setError(error.response?.data?.message || "Could not load this order");
    }
  };

  useEffect(() => {
    handleGetOrder();
  }, [orderId]);

  // Order aane se pehle (ya error aaye to) sirf message dikhao, crash nahi
  if (error) {
    return <p className="p-6 text-red-500 font-semibold">{error}</p>;
  }
  if (!currentOrder) {
    return <p className="p-6 text-gray-500">Loading...</p>;
  }

  return (
    <div className="max-w-4xl mx-auto p-4 flex flex-col gap-6">
      <div
        className="relative flex items-center gap-4 top-[20px] left-[20px] z-[10] mb-[10px] cursor-pointer"
        onClick={() => navigate("/")}
      >
        <IoArrowBack size={35} className="text-[#ff4d2d]" />
        <h1 className="text-2xl font-bold md:text-center">Track Order</h1>
      </div>

      {currentOrder.shopOrders?.map((shopOrder, index) => {
        const boy = shopOrder.assignedDeliveryBoy;
        const boyCoords = boy?.location?.coordinates;
        return (
          <div
            className="bg-white p-4 rounded-2xl shadow-md border-orange-300 space-y-4"
            key={index}
          >
            <div>
              <p className="text-lg font-bold mb-2 text-[#ff4d2d]">
                {shopOrder.shop?.name}
              </p>
              <p className="font-semibold">
                <span>Items:</span>{" "}
                {shopOrder.shopOrderItems?.map((i) => i.name).join(", ")}
              </p>
              <p>
                <span className="font-semibold">Subtotal:</span> ₹
                {shopOrder.subtotal}
              </p>
              <p className="mt-6">
                <span className="font-semibold">Delivery Address:</span>{" "}
                {currentOrder.deliveryAddress?.text}
              </p>
            </div>

            {shopOrder.status != "delivered" ? (
              <>
                {boy ? (
                  <div className="text-sm text-gray-700">
                    <p className="font-semibold">
                      <span>Delivery Boy Name:</span> {boy.fullname}
                    </p>
                    <p className="font-semibold">
                      <span>Delivery Boy contact No.:</span> {boy.mobile}
                    </p>
                  </div>
                ) : (
                  <p className="font-semibold">
                    Delivery Boy is not assigned yet.
                  </p>
                )}
              </>
            ) : (
              <p className="text-green-600 font-semibold text-lg">Delivered</p>
            )}

            {boy &&
              boyCoords?.length === 2 &&
              shopOrder.status !=
              "delivered"(
                <div className="h-[400px] w-full rounded-2xl overflow-hidden shadow-md">
                  <DeliveryBoyTracking
                    data={{
                      deliveryBoyLocation: {
                        lat: boyCoords[1],
                        lon: boyCoords[0],
                      },
                      customerLocation: {
                        lat: currentOrder.deliveryAddress?.latitude,
                        lon: currentOrder.deliveryAddress?.longitude,
                      },
                    }}
                  />
                </div>,
              )}
          </div>
        );
      })}
    </div>
  );
}

export default TrackOrderPage;

import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import User from "../models/user.model.js";
import DeliveryAssignment from "../models/deliveryAssignment.model.js";
import { sendDeliveryOtpMail } from "../utils/mail.js";
import Razorpay from "razorpay";
import dotenv from "dotenv";
dotenv.config();
console.log("RAZORPAY KEY:", process.env.RAZORPAY_KEY_ID);
console.log("SECRET EXISTS:", !!process.env.RAZORPAY_KEY_SECRET);

let instance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export const placeOrder = async (req, res) => {
  try {
    const { cartItems, paymentMethod, deliveryAddress } = req.body;

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ message: "cart is empty" });
    }
    if (
      !deliveryAddress?.text ||
      !deliveryAddress?.latitude ||
      !deliveryAddress?.longitude
    ) {
      return res.status(400).json({ message: "send complete deliveryAddress" });
    }
    const dbItems = await Item.find({
      _id: { $in: cartItems.map((i) => i._id) },
    });
    const itemMap = new Map(dbItems.map((i) => [i._id.toString(), i]));
    if (cartItems.some((i) => !itemMap.has(String(i._id)))) {
      return res.status(400).json({ message: "item not found" });
    }
    const groupItemsByShop = {};
    cartItems.forEach((item) => {
      const shopId = String(itemMap.get(String(item._id)).shop);
      if (!groupItemsByShop[shopId]) {
        groupItemsByShop[shopId] = [];
      }
      groupItemsByShop[shopId].push(item);
    });
    const shopOrders = await Promise.all(
      Object.keys(groupItemsByShop).map(async (shopId) => {
        const shop = await Shop.findById(shopId).populate("owner");

        if (!shop) {
          throw new Error("shop not found");
        }

        const items = groupItemsByShop[shopId];

        const subtotal = items.reduce((sum, i) => {
          const dbItem = itemMap.get(String(i._id));
          return sum + dbItem.price * (Number(i.quantity) || 0);
        }, 0);

        return {
          shop: shop._id,
          owner: shop.owner._id,
          subtotal,
          shopOrderItems: items.map((i) => {
            const dbItem = itemMap.get(String(i._id));
            return {
              item: dbItem._id,
              name: dbItem.name,
              price: dbItem.price,
              quantity: Number(i.quantity) || 0,
            };
          }),
        };
      }),
    );
    const totalAmount = shopOrders.reduce((sum, so) => sum + so.subtotal, 0);

    if (paymentMethod == "online") {
      const razorOrder = await instance.orders.create({
        amount: Math.round(totalAmount * 100),
        currency: "INR",
        receipt: `receipt_${Date.now()}`,
      });
      const newOrder = await Order.create({
        user: req.userId,
        paymentMethod,
        deliveryAddress,
        totalAmount,
        shopOrders,
        razorpayOrderId: razorOrder.id,
        payment: false,
      });
      return res.status(200).json({
        razorOrder,
        orderId: newOrder._id,
        key_id: process.env.RAZORPAY_KEY_ID,
      });
    }

    const newOrder = await Order.create({
      user: req.userId,
      paymentMethod,
      deliveryAddress,
      totalAmount,
      shopOrders,
    });
    await newOrder.populate(
      "shopOrders.shopOrderItems.item",
      "name image price",
    );
    await newOrder.populate("shopOrders.shop", "name");
    return res.status(201).json(newOrder);
  } catch (error) {
    console.log("PLACE ORDER ERROR:", error);
    console.log("ERROR MESSAGE:", error?.message);
    console.log("RAZORPAY ERROR:", error?.error);

    return res.status(500).json({
      message:
        error?.error?.description ||
        error?.message ||
        JSON.stringify(error) ||
        "Unknown place order error",
    });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_payment_id, orderId } = req.body;
    const payment = await instance.payments.fetch(razorpay_payment_id);
    if (!payment || payment.status != "captured") {
      return res.status(400).json({
        message: "payment not captured",
      });
    }
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(400).json({
        message: "order not found",
      });
    }
    order.payment = true;
    order.razorpayPaymentId = razorpay_payment_id;
    await order.save();
    await order.populate("shopOrders.shopOrderItems.item", "name image price");
    await order.populate("shopOrders.shop", "name");
    return res.status(200).json(order);
  } catch (error) {
    return res.status(400).json({
      message: `verify payment error ${error}`,
    });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const user = req.user;
    if (user.role == "user") {
      const orders = await Order.find({ user: user._id })
        .sort({ createdAt: -1 })
        .populate("shopOrders.shop", "name")
        .populate("shopOrders.owner", "fullname")
        .populate("shopOrders.shopOrderItems.item", "name image price");
      return res.status(200).json(orders);
    } else if (user.role == "owner") {
      const orders = await Order.find({ "shopOrders.owner": req.user._id })
        .sort({ createdAt: -1 })
        .populate("shopOrders.shop", "name")
        .populate("user", "fullname email mobile")
        .populate("shopOrders.shopOrderItems.item", "name image price");

      const filteredOrders = orders.map((order) => ({
        _id: order._id,
        paymentMethod: order.paymentMethod,
        user: order.user,
        shopOrders: order.shopOrders.find(
          (o) => o.owner?.toString() === req.user._id.toString(),
        ),
        createdAt: order.createdAt,
        deliveryAddress: order.deliveryAddress,
        payment: order.payment,
      }));

      return res.status(200).json(filteredOrders);
    }
    return res.status(200).json([]);
  } catch (error) {
    return res.status(500).json({ message: `get user order error ${error}` });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId, shopId } = req.params;
    const { status } = req.body;
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "order not found" });
    }

    const shopOrder = order.shopOrders.find((o) => o.shop == shopId);
    if (!shopOrder) {
      return res.status(400).json({ message: "shop order not found" });
    }
    if (String(shopOrder.owner) !== String(req.userId)) {
      return res.status(403).json({ message: "not allowed" });
    }
    const allowedStatus = [
      "pending",
      "preparing",
      "out of delivery",
      "delivered",
    ];
    if (!allowedStatus.includes(status)) {
      return res.status(400).json({ message: "invalid status" });
    }
    shopOrder.status = status;
    let deliveryBoysPayload = [];
    if (status == "out of delivery" && !shopOrder.assignment) {
      const { longitude, latitude } = order.deliveryAddress;
      const nearByDliveryBoys = await User.find({
        role: "deliveryboy",
        location: {
          $near: {
            $geometry: {
              type: "Point",
              coordinates: [Number(longitude), Number(latitude)],
            },
            $maxDistance: 5000,
          },
        },
      });
      const nearByIds = nearByDliveryBoys.map((b) => b._id);
      const busyIds = await DeliveryAssignment.find({
        assignedTo: { $in: nearByIds },
        status: { $nin: ["broadcasted", "completed"] },
      }).distinct("assignedTo");

      const busyIdSet = new Set(busyIds.map((id) => String(id)));
      const availableBoys = nearByDliveryBoys.filter(
        (b) => !busyIdSet.has(String(b._id)),
      );
      const candidates = availableBoys.map((b) => b._id);
      if (candidates.length == 0) {
        await order.save();
        return res.status(200).json({
          message:
            "order status updated but there is no available delivery boys",
          availableBoys: [],
        });
      }
      const deliveryAssignment = await DeliveryAssignment.create({
        order: order._id,
        shop: shopOrder.shop,
        shopOrderId: shopOrder._id,
        broadcastedTo: candidates,
        status: "broadcasted",
      });
      shopOrder.assignedDeliveryBoy = deliveryAssignment.assignedTo;
      shopOrder.assignment = deliveryAssignment._id;
      deliveryBoysPayload = availableBoys.map((b) => ({
        id: b._id,
        fullname: b.fullname,
        longitude: b.location.coordinates?.[0],
        latitude: b.location.coordinates?.[1],
        mobile: b.mobile,
      }));
    }

    await shopOrder.save();
    await order.save();
    const updatedShopOrder = order.shopOrders.find((o) => o.shop == shopId);
    await order.populate("shopOrders.shop", "name");
    await order.populate(
      "shopOrders.assignedDeliveryBoy",
      "fullname email mobile",
    );

    await res.status(200).json({
      shopOrder: updatedShopOrder,
      assignedDeliveryBoy: updatedShopOrder?.assignedDeliveryBoy,
      availableBoys: deliveryBoysPayload,
      assignment: updatedShopOrder?.assignment?._id,
    });
  } catch (error) {
    return res.status(500).json({ message: `order status error ${error}` });
  }
};

export const getDeliveryBoyAssignment = async (req, res) => {
  try {
    const deliveryBoyId = req.userId;
    const assignments = await DeliveryAssignment.find({
      broadcastedTo: deliveryBoyId,
      status: "broadcasted",
    })
      .populate("order")
      .populate("shop");

    const formated = assignments
      .filter((a) => a.order && a.shop)
      .map((a) => {
        const shopOrder = a.order.shopOrders.find((so) =>
          so._id.equals(a.shopOrderId),
        );
        return {
          assignmentId: a._id,
          orderId: a.order._id,
          shopName: a.shop.name,
          deliveryAddress: a.order.deliveryAddress,
          items: shopOrder?.shopOrderItems || [],
          subtotal: shopOrder?.subtotal,
        };
      });
    return res.status(200).json(formated);
  } catch (error) {
    return res.status(500).json({ message: `get Assignment error` });
  }
};

export const acceptOrder = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const assignment = await DeliveryAssignment.findById(assignmentId);
    if (!assignment) {
      return res.status(400).json({
        message: "assignment not found",
      });
    }
    if (assignment.status != "broadcasted") {
      return res.status(400).json({
        message: "Assignment is expired",
      });
    }
    const isBroadcastedToMe = assignment.broadcastedTo.some(
      (id) => String(id) === String(req.userId),
    );
    if (!isBroadcastedToMe) {
      return res.status(403).json({ message: "not allowed" });
    }
    const alreadyAssigned = await DeliveryAssignment.findOne({
      assignedTo: req.userId,
      status: { $nin: ["broadcasted", "completed"] },
    });
    if (alreadyAssigned) {
      return res.status(400).json({
        message: "you are already assigned to another order",
      });
    }

    assignment.assignedTo = req.userId;
    assignment.status = "assigned";
    assignment.acceptedAt = new Date();
    await assignment.save();

    const order = await Order.findById(assignment.order);
    if (!order) {
      return res.status(400).json({
        message: "order not found",
      });
    }
    const shopOrder = order.shopOrders.id(assignment.shopOrderId);
    if (!shopOrder) {
      return res.status(400).json({
        message: "shop order not found",
      });
    }
    shopOrder.assignedDeliveryBoy = req.userId;
    await order.save();
    return res.status(200).json({
      message: "order accepted",
    });
  } catch (error) {
    return res.status(400).json({
      message: `Accept order error ${error}`,
    });
  }
};

export const getCurrentOrder = async (req, res) => {
  try {
    const assignment = await DeliveryAssignment.findOne({
      assignedTo: req.userId,
      status: "assigned",
    })
      .populate("shop", "name")
      .populate("assignedTo", "fullname email mobile location")
      .populate({
        path: "order",
        populate: [{ path: "user", select: "fullname mobile" }],
      });
    if (!assignment) {
      return res.status(400).json({
        message: "Assignment not found",
      });
    }
    if (!assignment.order) {
      return res.status(400).json({
        message: "Order not found",
      });
    }
    const shopOrder = assignment.order.shopOrders.find((so) =>
      so._id.equals(assignment.shopOrderId),
    );
    if (!shopOrder) {
      return res.status(200).json({
        message: "shopOrder Not found",
      });
    }
    let deliveryBoyLocation = { lat: null, lon: null };
    if (assignment.assignedTo.location.coordinates.length == 2) {
      deliveryBoyLocation.lat = assignment.assignedTo.location.coordinates[1];
      deliveryBoyLocation.lon = assignment.assignedTo.location.coordinates[0];
    }

    let customerLocation = { lat: null, lon: null };
    if (assignment.order.deliveryAddress) {
      customerLocation.lat = assignment.order.deliveryAddress.latitude;
      customerLocation.lon = assignment.order.deliveryAddress.longitude;
    }
    res.status(200).json({
      _id: assignment.order._id,
      user: assignment.order.user,
      shopOrder: { ...shopOrder.toObject(), shopName: assignment.shop?.name },
      deliveryAddress: assignment.order.deliveryAddress,
      deliveryBoyLocation,
      customerLocation,
    });
  } catch (error) {
    return res.status(500).json({ message: `accept order error${error}` });
  }
};
export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId)
      .populate("user", "fullname mobile")
      .populate("shopOrders.shop", "name")
      .populate("shopOrders.assignedDeliveryBoy", "fullname mobile location")
      .populate("shopOrders.shopOrderItems.item", "name image price")
      .lean();
    if (!order) {
      return res.status(404).json({ message: "order not found" });
    }
    const me = String(req.userId);
    const allowed =
      String(order.user._id) === me ||
      order.shopOrders.some(
        (so) =>
          String(so.owner) === me || String(so.assignedDeliveryBoy?._id) === me,
      );
    if (!allowed) {
      return res.status(403).json({ message: "not allowed" });
    }
    return res.status(200).json(order);
  } catch (error) {
    return res.status(500).json({
      message: `get by Id order error ${error.message}`,
    });
  }
};

export const sendDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body;
    const order = await Order.findById(orderId).populate("user");
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!order || !shopOrder) {
      return res.status(400).json({
        message: "enter valid order/shopOrderid",
      });
    }
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    shopOrder.deliveryOtp = otp;
    shopOrder.otpExpires = Date.now() + 5 * 60 * 1000;
    await order.save();
    await sendDeliveryOtpMail(order.user, otp);
    return res.status(200).json({
      message: `Otp sent successfully to ${order?.user?.fullname}`,
    });
  } catch (error) {
    return res.status(500).json({
      message: `delivery otp error ${error}`,
    });
  }
};

export const verifyDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId, otp } = req.body;
    const order = await Order.findById(orderId).populate("user");
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!order || !shopOrder) {
      return res.status(400).json({
        message: "enter valid order/shopOrderid",
      });
    }
    if (
      shopOrder.deliveryOtp != otp ||
      !shopOrder.otpExpires ||
      shopOrder.otpExpires < Date.now()
    ) {
      return res.status(400).json({
        message: "Invalid/Expired Otp",
      });
    }
    shopOrder.status = "delivered";
    shopOrder.deliveredAt = Date.now();
    await order.save();

    await DeliveryAssignment.deleteOne({
      shopOrderId: shopOrder._id,
      order: order._id,
      assignedTo: shopOrder.assignedDeliveryBoy,
    });
    return res.status(200).json({
      message: "Order Delivered Successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: `verify delivery otp error ${error}`,
    });
  }
};

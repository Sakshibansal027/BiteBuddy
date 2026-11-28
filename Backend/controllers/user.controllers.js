import User from "../models/user.model.js";

export const getCurrentUser = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await User.findById(req.userId).select(
      "-password -resetOtp -otpExpires -isOtpVerified",
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(user);
  } catch (error) {
    console.log("CURRENT USER ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

export const updateUserLocation = async (req, res) => {
  try {
    const lat = Number(req.body.lat);
    const lon = Number(req.body.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res
        .status(400)
        .json({ message: "valid lat and lon are required" });
    }
    const user = await User.findByIdAndUpdate(req.userId, {
      location: {
        type: "Point",
        coordinates: [lon, lat],
      },
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ message: "location updated" });
  } catch (error) {
    console.log("UPDATE LOCATION ERROR:", error);
    return res.status(500).json({ message: error.message });
  }
};

import { useEffect } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import serverUrl from "../../config";

function useUpdateLocation() {
    const userId = useSelector((state) => state.user.userData?._id);
    const role = useSelector((state) => state.user.userData?.role);

    useEffect(() => {
        if (!userId || role !== "deliveryboy") return;
        if (!navigator.geolocation) return;

        const updateLocation = async (lat, lon) => {
            try {
                await axios.post(
                    `${serverUrl}/api/user/update-location`,
                    { lat, lon },
                    { withCredentials: true },
                );
            } catch (error) {
                console.log("UPDATE LOCATION ERROR:", error.response?.data || error.message);
            }
        };

        const watchId = navigator.geolocation.watchPosition(
            (pos) => updateLocation(pos.coords.latitude, pos.coords.longitude),
            (error) => console.log("Location not available:", error.message),
        );

        return () => navigator.geolocation.clearWatch(watchId);
    }, [userId, role]);
}

export default useUpdateLocation;
import { Route, Routes } from "react-router-dom";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import Home from "./pages/Home"
import ForgotPassword from "./pages/ForgotPassword";
import useGetCurrentUser from "./hooks/useGetCurrentUser";
import AddItem from "./pages/AddItem"
import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import useGetCity from "./hooks/useGetCity";
import useGetMyShop from "./hooks/useGetMyShop";
import CreateEditShop from "./pages/CreateEditShop";
import EditItem from "./pages/EditItem";
import useGetShopByCity from "./hooks/useGetShopByCity";
import useGetItemsByCity from "./hooks/useGetItemsByCity";
import CartPage from "./pages/CartPage";
import Checkout from "./pages/Checkout";
import OrderPlaced from "./pages/OrderPlaced";
import MyOrders from "./pages/MyOrders";
import useGetMyOrders from "./hooks/useGetMyOrder";
import useUpdateLocation from "./hooks/useUpdateLocation";
import TrackOrderPage from "./pages/TrackOrderPage";
import Shop from "./pages/Shop";

function App() {
  useGetCurrentUser();
  useGetCity();
  useGetMyShop();
  useGetShopByCity();
  useGetItemsByCity();
  useGetMyOrders();
  useUpdateLocation();
  const { userData, loading } = useSelector(state => state.user);

  if (loading) {
    return <div>Loading...</div>;
  }
  console.log(userData, loading)
  return (
    <Routes>
      <Route path="/" element={userData ? <Home /> : <Navigate to={"/signin"} />} />
      <Route path="/signup" element={!userData ? <SignUp /> : <Navigate to={"/"} />} />
      <Route path="/signin" element={!userData ? <SignIn /> : <Navigate to={"/"} />} />
      <Route path="/forgot-password" element={!userData ? <ForgotPassword /> : <Navigate to={"/"} />} />
      <Route path="/create-edit-shop" element={userData ? <CreateEditShop /> : <Navigate to={"/signin"} />} />
      <Route path="/add-item" element={userData ? <AddItem /> : <Navigate to={"/signin"} />} />
      <Route path="/edit-item/:itemId" element={userData ? <EditItem /> : <Navigate to={"/signin"} />} />
      <Route path="/cart" element={userData ? <CartPage /> : <Navigate to={"/signin"} />} />
      <Route path="/checkout" element={userData ? <Checkout /> : <Navigate to={"/signin"} />} />
      <Route path="/order-placed" element={userData ? <OrderPlaced /> : <Navigate to={"/signin"} />} />
      <Route path="/my-orders" element={userData ? <MyOrders /> : <Navigate to={"/signin"} />} />
      <Route path="/track-order/:orderId" element={userData ? <TrackOrderPage /> : <Navigate to={"/signin"} />} />
      <Route path="/shop/:shopId" element={userData ? <Shop /> : <Navigate to={"/signin"} />}></Route>
    </Routes>
  );
}
export default App;
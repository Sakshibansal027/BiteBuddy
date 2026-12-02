# BiteBuddy 

A full-stack food delivery web app (Zomato/Swiggy-style) built with the MERN stack. Customers browse shops and food in their city and place orders, shop owners manage their shop, menu and orders, and nearby delivery partners get notified when an order is ready to go out.

> **Status:** work in progress. See the [Roadmap](#roadmap) for what is done and what is next.

## Features

**Authentication**
- Email + password sign up / sign in (JWT stored in an httpOnly cookie)
- Google sign in (Firebase Auth)
- Forgot password with an email OTP (Nodemailer)
- Three roles: `user`, `owner` and `deliveryboy`

**Owner**
- Create / edit a shop and add, edit and delete menu items with image upload (Cloudinary)
- See incoming orders (customer details, items, subtotal) and update the order status: `pending → preparing → out of delivery → delivered`
- See which delivery partner has accepted an order

**Customer**
- Location detection (browser geolocation + Geoapify) to show shops and food items of the user's city, with a category filter
- Cart with quantity controls (Redux Toolkit)
- Checkout with a Leaflet map and address search, Cash on Delivery
- One order can contain items from several shops; it is split per shop on the server and prices are always read from the database
- "My Orders" page with the status of every shop's part of the order
- "Track Order" page showing each shop's status, the assigned delivery partner's name and phone, and a map with the delivery partner and the delivery address

**Delivery**
- When an owner marks an order as `out of delivery`, a delivery assignment is created and broadcast to delivery partners who are within 5 km of the customer's address and are not busy with another order (MongoDB `2dsphere` geo query)
- Delivery partners' location is updated from the browser (`watchPosition`)
- Delivery partners see the available orders in their dashboard and can accept one (an order can be accepted by only one partner, and a partner can hold one order at a time)
- After accepting, the dashboard shows the current order with a map of the delivery partner's position and the customer's address

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React 19, Vite, React Router, Redux Toolkit, Tailwind CSS v4, Axios |
| Maps / location | Leaflet + react-leaflet, Geoapify (reverse geocoding and address search) |
| Auth | JWT, bcryptjs, cookie-parser, Firebase Authentication (Google) |
| Backend | Node.js, Express 5 |
| Database | MongoDB + Mongoose 9 (geospatial index for nearby delivery partners) |
| File upload | Multer + Cloudinary |
| Email | Nodemailer (Gmail SMTP) |

## Project structure

```
BiteBuddy/
├── Backend/
│   ├── index.js           # server entry, middlewares, route mounting
│   ├── config/            # MongoDB connection
│   ├── models/            # user, shop, item, order, delivery assignment schemas
│   ├── controllers/       # auth, user, shop, items, order logic
│   ├── routes/            # URL -> controller mapping
│   ├── middlewares/       # isAuth (JWT), multer (uploads)
│   └── utils/             # token, mail, cloudinary helpers
└── Frontend/
    ├── firebase.js        # Firebase (Google login) setup
    ├── config.js          # backend URL
    └── src/
        ├── pages/         # SignIn, SignUp, Home, CreateEditShop, AddItem, EditItem,
        │                  # CartPage, Checkout, OrderPlaced, MyOrders, TrackOrderPage ...
        ├── components/    # Nav, dashboards (user / owner / delivery), cards
        ├── hooks/         # data-fetching hooks (current user, city, shops, items, orders, location)
        └── redux/         # store and slices (user, owner, map)
```

## Getting started

### Prerequisites
- Node.js 18+
- A MongoDB database (MongoDB Atlas free tier works)
- Accounts / keys for: Cloudinary, a Gmail app password, a Firebase project (Google sign in) and Geoapify

### 1. Clone

```bash
git clone https://github.com/Sakshibansal027/BiteBuddy.git
cd BiteBuddy
```

### 2. Backend

```bash
cd Backend
npm install
# create a .env file (see "Environment variables" below)
npm run dev              # runs on http://localhost:3000
```

### 3. Frontend

```bash
cd Frontend
npm install
# create a .env file (see "Environment variables" below)
npm run dev              # runs on http://localhost:5173
```

The frontend talks to the backend at `http://localhost:3000` (see `Frontend/config.js`), and the backend allows CORS from `http://localhost:5173`.

## Environment variables

`.env` files are git-ignored, so create them yourself.

**Backend/.env**

| Variable | Purpose |
|---|---|
| `MONGODB_URL` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign login tokens |
| `EMAIL` | Gmail address used to send OTP mails |
| `PASS` | Gmail **app password** for that address |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |

**Frontend/.env**

| Variable | Purpose |
|---|---|
| `VITE_API_KEY` | Firebase web API key (Google sign in) |
| `VITE_GEOAPIKEY` | Geoapify API key (city detection, address search) |

## API overview

All routes are prefixed with `/api`. Protected routes use the `token` cookie and the `isAuth` middleware.

| Prefix | Endpoints |
|---|---|
| `/auth` | `POST /signup`, `POST /signin`, `GET /signout`, `POST /send-otp`, `POST /verify-otp`, `POST /reset-password`, `POST /google-auth` |
| `/user` | `GET /current-user`, `POST /update-location` |
| `/shop` | `POST /create-edit`, `GET /get-my-shop`, `GET /get-by-city/:city` |
| `/item` | `POST /add-item`, edit item, `DELETE /delete/:itemId`, `GET /get-by-city/:city`, `GET /get-by-id/:itemId` |
| `/order` | `POST /place-order`, `GET /my-orders`, `POST /update-status/:orderId/:shopId`, `GET /get-assignments`, `GET /accept-order/:assignmentId`, `GET /get-current-order`, `GET /get-order-by-id/:orderId` |

## Roadmap

- [x] Authentication (email/password, Google, OTP reset)
- [x] Owner shop and menu management
- [x] City-based browsing, cart, checkout with map
- [x] Place order and My Orders (user and owner order cards)
- [x] Owner can update the order status
- [x] Delivery assignment broadcast to nearby delivery partners
- [x] Delivery partner dashboard with available orders
- [x] Delivery partner can accept an assignment and see the current order on a map
- [x] Customer Track Order page with the assigned delivery partner and map
- [ ] Delivery confirmation with an OTP ("Mark as delivered")
- [ ] Delivery partner can reject an assignment
- [ ] Clear the cart after a successful order
- [ ] Real-time updates and live location (Socket.io)
- [ ] Online payments (Razorpay)
- [ ] Ratings and reviews
- [ ] Deployment

## Author

**Sakshi** – B.Tech IT student and full-stack developer.

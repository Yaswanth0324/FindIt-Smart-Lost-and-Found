# FindIt – Smart Lost and Found Platform

FindIt is a Smart Peer-to-Peer Lost and Found Platform designed to help people recover lost belongings across colleges, universities, offices, and public places.

## Overview

- Report lost items and found items with private item photographs.
- Search and filter reports and discover potential matching items.
- Submit ownership verification claims reviewed directly by the finder—no mandatory administrator is required for normal ownership verification.
- Coordinate item handovers and receive notifications.

## Technology Stack

### Frontend
- React.js & Vite (JavaScript)
- Tailwind CSS
- React Router DOM
- Axios
- React Context API
- Lucide React
- React Hot Toast

### Backend
- Node.js & Express.js (JavaScript)
- MongoDB Atlas & Mongoose
- JWT (`jsonwebtoken`) & `bcryptjs`
- `dotenv`, `cors`, `helmet`, `cookie-parser`, `express-rate-limit`
- `express-validator`
- `multer` (memory storage with MongoDB Atlas `Buffer` persistence for item photos and claim evidence)

### Planned Future Integrations
- Socket.IO for real-time notifications
- Nodemailer for email notifications

## Project Structure

```text
FindIt/
├── client/          # React + Vite frontend
├── server/          # Node.js + Express backend
├── docs/            # Architecture, API, and development documentation
├── screenshots/     # Project screenshots
└── package.json     # Root workspace scripts
```

## Getting Started

1. **Install dependencies** in the root, `client/`, and `server/` directories:
   ```bash
   npm install
   npm install --prefix client
   npm install --prefix server
   ```

2. **Configure environment variables**:
   - Copy `client/.env.example` to `client/.env` and set `VITE_API_URL`.
   - Copy `server/.env.example` to `server/.env` and populate the required secrets and configuration values.

3. **Run development servers**:
   ```bash
   npm run dev        # Run both frontend and backend concurrently
   npm run client     # Run frontend only
   npm run server     # Run backend only
   ```
